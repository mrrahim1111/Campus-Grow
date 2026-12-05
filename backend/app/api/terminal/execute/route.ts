import { NextResponse } from "next/server";
import { execFile, spawn } from "node:child_process";
import { promises as fs } from "node:fs";
import path from "node:path";
import os from "node:os";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_CODE_BYTES = 256 * 1024; // 256 KB max single source size
const MAX_WORKSPACE_BYTES = 1024 * 1024; // 1 MB max multi-file sandbox size
const MAX_OUTPUT_BYTES = 64 * 1024; // 64 KB output buffer cap
const EXEC_TIMEOUT_MS = 5000;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_EXECS = 25;

const executionRateMap = new Map<string, { count: number; resetAt: number }>();

function isRateLimited(req: Request): boolean {
  const fwd = req.headers.get("x-forwarded-for") || "local";
  const key = fwd.split(",")[0].trim() || "local";
  const now = Date.now();
  const entry = executionRateMap.get(key);
  if (!entry || now > entry.resetAt) {
    executionRateMap.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }
  if (entry.count >= RATE_LIMIT_MAX_EXECS) return true;
  entry.count += 1;
  return false;
}

function createIsolatedEnv(sandboxDir: string): NodeJS.ProcessEnv {
  return {
    NODE_ENV: "test",
    PATH: "/usr/local/bin:/usr/bin:/bin",
    LANG: "en_US.UTF-8",
    LC_ALL: "en_US.UTF-8",
    HOME: sandboxDir,
    TMPDIR: sandboxDir,
    // Disable outbound network proxy paths by default inside sandbox
    http_proxy: "http://127.0.0.1:0",
    https_proxy: "http://127.0.0.1:0",
    HTTP_PROXY: "http://127.0.0.1:0",
    HTTPS_PROXY: "http://127.0.0.1:0",
    ALL_PROXY: "http://127.0.0.1:0",
  };
}

// Strict static security policy against secret exfiltration, network abuse, and filesystem escape
const FORBIDDEN_SECURITY_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  { pattern: /\/etc\/(shadow|passwd|hosts)/i, reason: "Sensitive system file access blocked." },
  { pattern: /\/proc\/|\/sys\/|\/dev\/tcp/i, reason: "Kernel/proc/socket device access blocked." },
  { pattern: /\.env(\.local|\.production|\.development)?/i, reason: "Environment secret file access blocked." },
  { pattern: /\.git\/|id_rsa|\.ssh/i, reason: "Repository/SSH credential access blocked." },
  { pattern: /process\.env|os\.environ|getenv\s*\(/i, reason: "Environment variable inspection blocked." },
  { pattern: /child_process|subprocess|os\.system|os\.popen|Runtime\.getRuntime\(\)\.exec/i, reason: "Nested subprocess execution blocked." },
  { pattern: /:\(\)\s*\{\s*:\|:&\s*\}\s*;:/, reason: "Fork bomb signature blocked." },
  { pattern: /rm\s+-rf\s+(\/|~|\$HOME|\/usr|\/etc|\/bin|\.\.)/i, reason: "Destructive filesystem command blocked." },
  { pattern: /mkfs|dd\s+if=|shutdown|reboot/i, reason: "System administration command blocked." },
  { pattern: /\b(curl|wget|nc|netcat|ncat|ssh|scp|sftp|telnet|nmap)\b/i, reason: "Outbound network binary blocked." },
  { pattern: /(import\s+socket|require\(['"](http|https|net|dgram|tls|child_process|fs)['"]\))/i, reason: "Network or unrestricted host I/O module blocked." },
  { pattern: /(urllib\.request|http\.client|requests\.(get|post|put|delete))/i, reason: "Outbound HTTP client call blocked in sandbox." },
];

const BASH_ALLOWED_COMMANDS = new Set([
  "ls",
  "pwd",
  "echo",
  "cat",
  "head",
  "tail",
  "wc",
  "grep",
  "sort",
  "date",
  "mkdir",
  "touch",
  "clang",
  "python3",
  "node",
]);

function checkSecurityViolations(code: string, language: string): string | null {
  for (const { pattern, reason } of FORBIDDEN_SECURITY_PATTERNS) {
    if (pattern.test(code)) {
      return `Sandbox Security Policy Violation: ${reason}`;
    }
  }

  if (language === "bash") {
    if (/[`$|;&><]|\$\(/.test(code)) {
      return "Sandbox Security Policy Violation: Shell chaining, pipes, redirection, and command substitution are disabled in bash sandbox.";
    }
    const lines = code
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith("#"));
    for (const line of lines) {
      const cmd = line.split(/\s+/)[0];
      if (!BASH_ALLOWED_COMMANDS.has(cmd)) {
        return `Sandbox Command Allowlist Violation: '${cmd}' is not an allowed sandbox command.`;
      }
      if (line.includes("..") || line.startsWith("/")) {
        return "Sandbox Filesystem Violation: Only relative paths inside the project sandbox are permitted.";
      }
    }
  }

  return null;
}

function truncateOutput(output: string): string {
  if (output.length > MAX_OUTPUT_BYTES) {
    return (
      output.slice(0, MAX_OUTPUT_BYTES) +
      "\n\n[CampusGrow Sandbox Notice: Output truncated at 64 KB limit.]"
    );
  }
  return output;
}

function resolveSafeSandboxPath(sandboxDir: string, relativePath: string): string | null {
  const cleaned = relativePath.replace(/^\/+/, "");
  if (!cleaned || cleaned.includes("..") || path.isAbsolute(cleaned)) {
    return null;
  }
  const target = path.resolve(sandboxDir, cleaned);
  if (!target.startsWith(sandboxDir + path.sep) && target !== sandboxDir) {
    return null;
  }
  return target;
}

interface ExecuteRequest {
  language: "c" | "python" | "javascript" | "java" | "bash" | "sql";
  code: string;
  stdin?: string;
  command?: string;
  files?: Record<string, string>;
  entryFile?: string;
}

export async function POST(req: Request) {
  let sandboxDir: string | null = null;

  try {
    if (isRateLimited(req)) {
      return NextResponse.json(
        {
          success: false,
          stdout: "",
          stderr: "Sandbox rate limit exceeded (max 25 executions per minute). Please wait briefly.",
          exitCode: 429,
          executionTimeMs: 0,
        },
        { status: 429 }
      );
    }

    const body: ExecuteRequest = await req.json();
    const { language, code = "", stdin = "", files, entryFile } = body;
    const sourceCode = code || body.command || "";

    if (!sourceCode.trim() && (!files || Object.keys(files).length === 0)) {
      return NextResponse.json({ error: "No code or command provided" }, { status: 400 });
    }

    if (Buffer.byteLength(sourceCode, "utf8") > MAX_CODE_BYTES) {
      return NextResponse.json(
        { error: "Source code exceeds the 256 KB sandbox limit." },
        { status: 413 }
      );
    }

    // Validate all provided source inputs against security policy
    const violation = checkSecurityViolations(sourceCode, language);
    if (violation) {
      return NextResponse.json(
        {
          success: false,
          stdout: "",
          stderr: violation,
          exitCode: 126,
          executionTimeMs: 0,
        },
        { status: 403 }
      );
    }

    if (files) {
      let totalSize = 0;
      for (const [fname, content] of Object.entries(files)) {
        const str = String(content || "");
        totalSize += Buffer.byteLength(str, "utf8");
        if (totalSize > MAX_WORKSPACE_BYTES) {
          return NextResponse.json(
            { error: "Workspace files exceed 1 MB sandbox limit." },
            { status: 413 }
          );
        }
        const fViolation = checkSecurityViolations(str, fname.endsWith(".sh") ? "bash" : language);
        if (fViolation) {
          return NextResponse.json(
            {
              success: false,
              stdout: "",
              stderr: `[${fname}] ${fViolation}`,
              exitCode: 126,
              executionTimeMs: 0,
            },
            { status: 403 }
          );
        }
      }
    }

    // Create dedicated isolated temporary directory per execution
    sandboxDir = await fs.mkdtemp(path.join(os.tmpdir(), "cg_sandbox_"));
    const safeEnv = createIsolatedEnv(sandboxDir);
    const startMs = performance.now();

    // Write multi-file workspace inside sandboxDir if supplied
    if (files) {
      for (const [relPath, content] of Object.entries(files)) {
        const safeTarget = resolveSafeSandboxPath(sandboxDir, relPath);
        if (!safeTarget) {
          return NextResponse.json(
            { error: `Invalid sandbox file path: ${relPath}` },
            { status: 400 }
          );
        }
        await fs.mkdir(path.dirname(safeTarget), { recursive: true });
        await fs.writeFile(safeTarget, String(content || ""), "utf-8");
      }
    }

    // ── 1. C COMPILATION & EXECUTION ──────────────────────────────────────────
    if (language === "c") {
      const targetEntry = entryFile
        ? resolveSafeSandboxPath(sandboxDir, entryFile)
        : path.join(sandboxDir, "main.c");
      if (!targetEntry) {
        return NextResponse.json({ error: "Invalid entryFile path" }, { status: 400 });
      }
      if (!files || !entryFile) {
        await fs.writeFile(targetEntry, sourceCode, "utf-8");
      }
      const binPath = path.join(sandboxDir, "program.out");

      const cFiles: string[] = [targetEntry];
      if (files) {
        for (const f of Object.keys(files)) {
          if (f.endsWith(".c") && path.resolve(sandboxDir, f) !== targetEntry) {
            const p = resolveSafeSandboxPath(sandboxDir, f);
            if (p) cFiles.push(p);
          }
        }
      }

      const compileResult = await runProcess(
        "clang",
        ["-O2", "-Wall", "-Wextra", "-std=c11", ...cFiles, `-I${path.join(sandboxDir, "include")}`, `-I${sandboxDir}`, "-o", binPath, "-lm"],
        sandboxDir,
        safeEnv,
        7000
      );

      if (compileResult.exitCode !== 0) {
        return NextResponse.json({
          success: false,
          stdout: truncateOutput(compileResult.stdout),
          stderr: truncateOutput(compileResult.stderr || "C compilation failed."),
          exitCode: compileResult.exitCode,
          executionTimeMs: Math.round(performance.now() - startMs),
          compiler: "clang (Isolated Sandbox)",
          phase: "compilation",
        });
      }

      const runResult = await runProcess(binPath, [], sandboxDir, safeEnv, EXEC_TIMEOUT_MS, stdin);
      return NextResponse.json({
        success: runResult.exitCode === 0,
        stdout: truncateOutput(runResult.stdout),
        stderr: truncateOutput(runResult.stderr),
        exitCode: runResult.exitCode,
        executionTimeMs: Math.round(performance.now() - startMs),
        compiler: "clang -O2 (Isolated Sandbox)",
        phase: "execution",
      });
    }

    // ── 2. PYTHON 3 EXECUTION ─────────────────────────────────────────────────
    if (language === "python") {
      const targetEntry = entryFile
        ? resolveSafeSandboxPath(sandboxDir, entryFile)
        : path.join(sandboxDir, "main.py");
      if (!targetEntry) {
        return NextResponse.json({ error: "Invalid entryFile path" }, { status: 400 });
      }
      if (!files || !entryFile) {
        await fs.writeFile(targetEntry, sourceCode, "utf-8");
      }

      const runResult = await runProcess(
        "python3",
        ["-I", "-u", targetEntry],
        sandboxDir,
        safeEnv,
        EXEC_TIMEOUT_MS,
        stdin
      );
      return NextResponse.json({
        success: runResult.exitCode === 0,
        stdout: truncateOutput(runResult.stdout),
        stderr: truncateOutput(runResult.stderr),
        exitCode: runResult.exitCode,
        executionTimeMs: Math.round(performance.now() - startMs),
        compiler: "Python 3 (-I Isolated Sandbox)",
      });
    }

    // ── 3. JAVASCRIPT / NODE.JS EXECUTION ─────────────────────────────────────
    if (language === "javascript") {
      const targetEntry = entryFile
        ? resolveSafeSandboxPath(sandboxDir, entryFile)
        : path.join(sandboxDir, "main.js");
      if (!targetEntry) {
        return NextResponse.json({ error: "Invalid entryFile path" }, { status: 400 });
      }
      if (!files || !entryFile) {
        await fs.writeFile(targetEntry, sourceCode, "utf-8");
      }

      const runResult = await runProcess(
        process.execPath,
        ["--disallow-code-generation-from-strings", "--max-old-space-size=128", targetEntry],
        sandboxDir,
        safeEnv,
        EXEC_TIMEOUT_MS,
        stdin
      );
      return NextResponse.json({
        success: runResult.exitCode === 0,
        stdout: truncateOutput(runResult.stdout),
        stderr: truncateOutput(runResult.stderr),
        exitCode: runResult.exitCode,
        executionTimeMs: Math.round(performance.now() - startMs),
        compiler: "Node.js V8 (128MB Memory-Capped Sandbox)",
      });
    }

    // ── 4. JAVA EXECUTION ─────────────────────────────────────────────────────
    if (language === "java") {
      const classMatch = sourceCode.match(/public\s+class\s+([A-Za-z0-9_]+)/);
      const className = classMatch ? classMatch[1] : "Main";
      const javaPath = path.join(sandboxDir, `${className}.java`);
      await fs.writeFile(javaPath, sourceCode, "utf-8");

      const compileResult = await runProcess("javac", [javaPath], sandboxDir, safeEnv, 7000);
      if (compileResult.exitCode !== 0) {
        return NextResponse.json({
          success: false,
          stdout: truncateOutput(compileResult.stdout),
          stderr: truncateOutput(compileResult.stderr || "Java compilation failed."),
          exitCode: compileResult.exitCode,
          executionTimeMs: Math.round(performance.now() - startMs),
          compiler: "javac (Isolated Sandbox)",
          phase: "compilation",
        });
      }

      const runResult = await runProcess(
        "java",
        ["-Xmx128m", "-cp", sandboxDir, className],
        sandboxDir,
        safeEnv,
        EXEC_TIMEOUT_MS,
        stdin
      );
      return NextResponse.json({
        success: runResult.exitCode === 0,
        stdout: truncateOutput(runResult.stdout),
        stderr: truncateOutput(runResult.stderr),
        exitCode: runResult.exitCode,
        executionTimeMs: Math.round(performance.now() - startMs),
        compiler: "OpenJDK (128MB Heap-Capped Sandbox)",
      });
    }

    // ── 5. SQL EXECUTION (SQLITE3 IN SANDBOX) ─────────────────────────────────
    if (language === "sql") {
      const dbPath = path.join(sandboxDir, "sandbox.db");
      const runResult = await runProcess(
        "sqlite3",
        ["-header", "-column", dbPath],
        sandboxDir,
        safeEnv,
        4000,
        sourceCode + "\n"
      );

      return NextResponse.json({
        success: !runResult.stderr && runResult.exitCode === 0,
        stdout: truncateOutput(runResult.stdout || "(Query executed with 0 rows returned)\n"),
        stderr: truncateOutput(runResult.stderr),
        exitCode: runResult.exitCode,
        executionTimeMs: Math.round(performance.now() - startMs),
        compiler: "SQLite 3 (Isolated Sandbox DB)",
      });
    }

    // ── 6. ALLOWLISTED TERMINAL COMMANDS ──────────────────────────────────────
    if (language === "bash") {
      const shPath = path.join(sandboxDir, "cmd.sh");
      await fs.writeFile(shPath, sourceCode, "utf-8");
      const runResult = await runProcess("bash", [shPath], sandboxDir, safeEnv, 4000, stdin);

      return NextResponse.json({
        success: runResult.exitCode === 0,
        stdout: truncateOutput(runResult.stdout),
        stderr: truncateOutput(runResult.stderr),
        exitCode: runResult.exitCode,
        executionTimeMs: Math.round(performance.now() - startMs),
        compiler: "Allowlisted Sandbox Shell",
      });
    }

    return NextResponse.json({ error: "Unsupported language" }, { status: 400 });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Server execution failure";
    return NextResponse.json({ error: msg }, { status: 500 });
  } finally {
    if (sandboxDir) {
      await fs.rm(sandboxDir, { recursive: true, force: true }).catch(() => {});
    }
  }
}

function runProcess(
  command: string,
  args: string[],
  cwd: string,
  env: NodeJS.ProcessEnv,
  timeoutMs: number,
  stdin?: string
): Promise<{ stdout: string; stderr: string; exitCode: number }> {
  return new Promise((resolve) => {
    try {
      const child = spawn(command, args, {
        cwd,
        env,
        timeout: timeoutMs,
        killSignal: "SIGKILL",
      });

      let stdout = "";
      let stderr = "";

      if (stdin) {
        child.stdin.write(stdin);
      }
      child.stdin.end();

      child.stdout.on("data", (d) => {
        if (stdout.length < MAX_OUTPUT_BYTES) stdout += d.toString();
      });

      child.stderr.on("data", (d) => {
        if (stderr.length < MAX_OUTPUT_BYTES) stderr += d.toString();
      });

      child.on("close", (code, signal) => {
        if (signal === "SIGKILL") {
          stderr += "\n[Sandbox Notice: Execution terminated after exceeding time limit.]";
        }
        resolve({ stdout, stderr, exitCode: code ?? (signal ? 124 : 0) });
      });

      child.on("error", (err: NodeJS.ErrnoException) => {
        if (err.code === "ENOENT") {
          resolve({
            stdout: "",
            stderr: `Runtime binary '${command}' is not installed in this deployment container.`,
            exitCode: 127,
          });
          return;
        }
        resolve({ stdout, stderr: err.message, exitCode: 1 });
      });
    } catch (err: unknown) {
      resolve({
        stdout: "",
        stderr: err instanceof Error ? err.message : "Process spawn failed",
        exitCode: 1,
      });
    }
  });
}
