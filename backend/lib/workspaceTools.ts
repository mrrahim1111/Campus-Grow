import type { LanguageKey, ProjectFile } from "@/lib/workspaceProjects";

const BLOCKED_WORKSPACE_PATHS = [
  /^\.env/i,
  /\.pem$/i,
  /\.key$/i,
  /\.jks$/i,
  /\.keystore$/i,
  /key\.properties$/i,
];

export function resolveSafeWorkspacePath(rawPath: string): string | null {
  const cleaned = rawPath.replace(/\\/g, "/").replace(/^\/+/, "").trim();
  if (!cleaned || cleaned.includes("..")) return null;
  if (BLOCKED_WORKSPACE_PATHS.some((rx) => rx.test(cleaned))) return null;
  return cleaned;
}

export function listFilesTool(files: Record<string, ProjectFile>): string[] {
  return Object.keys(files).sort();
}

export function readFileTool(
  files: Record<string, ProjectFile>,
  filePath: string
): { ok: boolean; content?: string; error?: string } {
  const safe = resolveSafeWorkspacePath(filePath);
  if (!safe) return { ok: false, error: `Blocked or invalid path: ${filePath}` };
  const file = files[safe];
  if (!file) return { ok: false, error: `File not found: ${safe}` };
  return { ok: true, content: file.content };
}

export function searchFilesTool(
  files: Record<string, ProjectFile>,
  query: string
): Array<{ path: string; line: number; preview: string }> {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const matches: Array<{ path: string; line: number; preview: string }> = [];
  for (const [path, file] of Object.entries(files)) {
    const lines = file.content.split("\n");
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].toLowerCase().includes(q)) {
        matches.push({ path, line: i + 1, preview: lines[i].trim().slice(0, 140) });
        if (matches.length >= 40) return matches;
      }
    }
  }
  return matches;
}

export function writeFileTool(
  files: Record<string, ProjectFile>,
  filePath: string,
  content: string,
  language: LanguageKey
): { ok: boolean; path?: string; error?: string } {
  const safe = resolveSafeWorkspacePath(filePath);
  if (!safe) return { ok: false, error: `Blocked or invalid path: ${filePath}` };
  files[safe] = { name: safe, content, language, size: content.length, lastModified: new Date().toISOString() };
  return { ok: true, path: safe };
}

export function deleteFileTool(
  files: Record<string, ProjectFile>,
  filePath: string,
  confirmDestructive: boolean
): { ok: boolean; requiresApproval?: boolean; error?: string } {
  const safe = resolveSafeWorkspacePath(filePath);
  if (!safe) return { ok: false, error: `Blocked or invalid path: ${filePath}` };
  if (!files[safe]) return { ok: false, error: `File not found: ${safe}` };
  if (!confirmDestructive) {
    return {
      ok: false,
      requiresApproval: true,
      error: `Deleting ${safe} requires explicit user confirmation.`,
    };
  }
  delete files[safe];
  return { ok: true };
}

export function buildSecretFreeExportBundle(
  title: string,
  files: Record<string, ProjectFile>
): { title: string; exportedAt: string; fileCount: number; files: Record<string, string> } {
  const safeFiles: Record<string, string> = {};
  for (const [path, file] of Object.entries(files)) {
    const safe = resolveSafeWorkspacePath(path);
    if (!safe) continue;
    safeFiles[safe] = file.content;
  }
  return {
    title,
    exportedAt: new Date().toISOString(),
    fileCount: Object.keys(safeFiles).length,
    files: safeFiles,
  };
}

export function buildMultiFilePreviewHtml(
  files: Record<string, ProjectFile>
): string | null {
  const htmlEntry =
    files["index.html"] ||
    files["public/index.html"] ||
    Object.entries(files).find(([k, f]) => k.endsWith(".html") || f.name.endsWith(".html"))?.[1];

  if (!htmlEntry) return null;

  let html = htmlEntry.content;

  html = html.replace(
    /<link\s+[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["'][^>]*>/gi,
    (full, href: string) => {
      const normalized = href.replace(/^\.\//, "");
      const cssFile = files[normalized] || files[`public/${normalized}`];
      if (!cssFile) return full;
      return `<style>\n${cssFile.content}\n</style>`;
    }
  );

  html = html.replace(
    /<script\s+[^>]*src=["']([^"']+)["'][^>]*>\s*<\/script>/gi,
    (full, src: string) => {
      const normalized = src.replace(/^\.\//, "");
      const jsFile = files[normalized] || files[`public/${normalized}`];
      if (!jsFile) return full;
      return `<script>\n${jsFile.content}\n</script>`;
    }
  );

  const bridgeScript = `<script>
window.addEventListener('error', function(e) {
  window.parent.postMessage({ source: 'cg-preview', type: 'error', message: e.message || 'Preview error' }, '*');
});
</script>`;

  if (html.includes("</head>")) {
    html = html.replace("</head>", `${bridgeScript}</head>`);
  } else {
    html = `${bridgeScript}${html}`;
  }

  return html;
}
