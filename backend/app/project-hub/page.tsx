"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import PaywallGate from "@/components/PaywallGate";
import CGPointsIcon from "@/components/CGPointsIcon";
import StudentAvatar from "@/components/StudentAvatar";
import { useSupabaseUser } from "@/hooks/useSupabaseUser";
import {
  AgentKitBuildResult,
  AGENTKIT_BLUEPRINTS,
  buildAgentKitProject,
  validateProjectCode,
  ProjectSnapshot,
  ProjectValidationResult,
} from "@/lib/agentkitEngine";
import {
  LanguageKey,
  ProjectFile,
} from "@/lib/workspaceProjects";
import {
  buildMultiFilePreviewHtml,
  buildSecretFreeExportBundle,
} from "@/lib/workspaceTools";

export default function ProjectHubPage() {
  return (
    <PaywallGate featureKey="project-hub" previewMode={true}>
      <AutonomousProjectHubIDE />
    </PaywallGate>
  );
}

interface ModelOption {
  id: string;
  provider: string;
  label: string;
  creditMultiplier: number;
}

interface SavedProjectMeta {
  id: string;
  title: string;
  description: string;
  prompt: string;
  primary_language: string;
  status: string;
  credits_spent: number;
  updated_at: string;
}

interface AgentExecutionStep {
  stage: string;
  status: "completed" | "failed" | "skipped";
  detail: string;
}

interface ProjectPlanSpec {
  title: string;
  summary: string;
  requirements: string[];
  techStack: string[];
  architecture: string;
  fileStructure: string[];
  databaseDesign: string;
  phases: Array<{
    id: string;
    title: string;
    detail: string;
    status: "pending" | "running" | "completed" | "failed" | "waiting_for_approval" | "cancelled";
  }>;
  recommendedLanguage: LanguageKey;
  estimatedCredits: number;
}

interface AgentChatEntry {
  id: string;
  role: "user" | "agent";
  text: string;
  steps?: AgentExecutionStep[];
  changedFiles?: string[];
  creditsCharged?: number;
  plan?: ProjectPlanSpec;
  planPrompt?: string;
}

interface PendingEstimate {
  prompt: string;
  mode: "create" | "edit" | "debug";
  language?: LanguageKey;
  estimatedCredits: number;
  minCredits: number;
  maxCredits: number;
  explanation: string;
  balance: number;
  canAfford: boolean;
}

type ActivityTab = "explorer" | "search" | "projects" | "git";
type BottomPanelTab = "terminal" | "output" | "problems" | "preview";

function getFileLanguageBadge(filename: string): { label: string; icon: string } {
  if (filename.endsWith(".c")) return { label: "C11", icon: "🇨" };
  if (filename.endsWith(".h")) return { label: "Header", icon: "📄" };
  if (filename.endsWith(".py")) return { label: "Python 3", icon: "🐍" };
  if (filename.endsWith(".java")) return { label: "Java", icon: "☕" };
  if (filename.endsWith(".ts") || filename.endsWith(".tsx")) return { label: "TypeScript", icon: "📘" };
  if (filename.endsWith(".js")) return { label: "JavaScript", icon: "⚡" };
  if (filename.endsWith(".sql")) return { label: "SQL", icon: "🗄️" };
  if (filename.endsWith(".html")) return { label: "HTML5", icon: "🌐" };
  if (filename.endsWith(".css")) return { label: "CSS", icon: "🎨" };
  if (filename.endsWith(".json")) return { label: "JSON", icon: "📦" };
  if (filename.endsWith(".md")) return { label: "Markdown", icon: "📖" };
  return { label: "Text", icon: "📄" };
}

function AutonomousProjectHubIDE() {
  const { profile } = useSupabaseUser();
  const [activeProject, setActiveProject] = useState<AgentKitBuildResult | null>(null);
  const [persistedProjectId, setPersistedProjectId] = useState<string | null>(null);
  const [savedProjects, setSavedProjects] = useState<SavedProjectMeta[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isRunning, setIsRunning] = useState(false);

  // Real configured models & CG Points
  const [models, setModels] = useState<ModelOption[]>([]);
  const [selectedModel, setSelectedModel] = useState<string>("");
  const [creditBalance, setCreditBalance] = useState<number | null>(null);
  const [creditAllowance, setCreditAllowance] = useState<number>(60);

  // IDE Layout State
  const [activeActivity, setActiveActivity] = useState<ActivityTab>("explorer");
  const [showPrimarySidebar, setShowPrimarySidebar] = useState(true);
  const [showBottomPanel, setShowBottomPanel] = useState(true);
  const [showAgentPanel, setShowAgentPanel] = useState(true);
  const [activeBottomTab, setActiveBottomTab] = useState<BottomPanelTab>("terminal");

  // Editor State
  const [openTabs, setOpenTabs] = useState<string[]>([]);
  const [activeTabFile, setActiveTabFile] = useState<string>("");
  const [dirtyFiles, setDirtyFiles] = useState<Record<string, boolean>>({});
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [cursorPosition, setCursorPosition] = useState({ line: 1, col: 1 });

  // Explorer, Search, Rename & File Modals
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({
    include: true,
    src: true,
    tests: true,
    db: true,
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [newFileModalOpen, setNewFileModalOpen] = useState(false);
  const [newFileNameInput, setNewFileNameInput] = useState("");
  const [renameTarget, setRenameTarget] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [renameProjectOpen, setRenameProjectOpen] = useState(false);
  const [renameProjectInput, setRenameProjectInput] = useState("");
  const [deleteConfirmProject, setDeleteConfirmProject] = useState<SavedProjectMeta | null>(null);

  // Diagnostics, Snapshots, Sandbox Output
  const [validationResult, setValidationResult] = useState<ProjectValidationResult | null>(null);
  const [lastDiagnostics, setLastDiagnostics] = useState<string>("");
  const [snapshots, setSnapshots] = useState<ProjectSnapshot[]>([]);
  const [showSnapshotModal, setShowSnapshotModal] = useState(false);
  const [pendingEstimate, setPendingEstimate] = useState<PendingEstimate | null>(null);

  // Terminal
  const [terminalHistory, setTerminalHistory] = useState<
    Array<{ type: "input" | "output" | "error" | "system"; text: string }>
  >([
    { type: "system", text: "CampusGrow Autonomous IDE Sandbox Initialized (Isolated Tempfs + Network Guard)" },
    { type: "output", text: "Type 'run' to execute project in isolated sandbox, 'test', 'ls', 'cat <file>', or 'clear'." },
  ]);
  const [terminalInput, setTerminalInput] = useState("");
  const terminalBottomRef = useRef<HTMLDivElement | null>(null);

  // Agent Conversation Panel
  const [agentPrompt, setAgentPrompt] = useState("");
  const [agentMode, setAgentMode] = useState<"plan" | "create" | "edit" | "debug" | "ask">("plan");
  const [agentHistory, setAgentHistory] = useState<AgentChatEntry[]>([]);
  const agentBottomRef = useRef<HTMLDivElement | null>(null);
  const agentAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const initial = buildAgentKitProject("High-throughput LRU cache in C11", "c");
    setActiveProject(initial);
    setValidationResult(initial.validation || null);
    setSnapshots(initial.snapshots || []);
    const fileNames = Object.keys(initial.files);
    setOpenTabs(fileNames.slice(0, 4));
    setActiveTabFile(fileNames[0] || "");

    fetch("/api/ai/capabilities")
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.models) && d.models.length > 0) {
          setModels(d.models);
          setSelectedModel(d.models[0].id);
        }
      })
      .catch(() => {});

    refreshCredits();
    loadSavedProjects();

    const onPreviewMessage = (event: MessageEvent) => {
      if (event.data?.source === "cg-preview" && event.data?.type === "error") {
        setLastDiagnostics((prev) =>
          prev ? `${prev}\n[Preview Error] ${event.data.message}` : `[Preview Error] ${event.data.message}`
        );
      }
    };
    window.addEventListener("message", onPreviewMessage);
    return () => window.removeEventListener("message", onPreviewMessage);
  }, []);

  useEffect(() => {
    terminalBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [terminalHistory]);

  useEffect(() => {
    agentBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [agentHistory, isGenerating]);

  const refreshCredits = async () => {
    try {
      const res = await fetch("/api/credits", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data?.wallet) {
          setCreditBalance(data.wallet.balance);
          setCreditAllowance(data.wallet.monthlyAllowance);
        }
      }
    } catch {
      // ignore
    }
  };

  const loadSavedProjects = async () => {
    try {
      const res = await fetch("/api/project-hub/projects", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setSavedProjects(data.projects || []);
      }
    } catch {
      // ignore
    }
  };

  const handleOpenSavedProject = async (proj: SavedProjectMeta) => {
    try {
      const res = await fetch(`/api/project-hub/projects?projectId=${proj.id}`);
      if (!res.ok) return;
      const data = await res.json();
      const loadedFiles: Record<string, ProjectFile> = {};
      for (const f of data.files || []) {
        loadedFiles[f.path] = {
          name: f.path,
          language: (f.language || "python") as LanguageKey,
          content: f.content || "",
          size: (f.content || "").length,
        };
      }
      const restored: AgentKitBuildResult = {
        id: data.project.id,
        title: data.project.title,
        description: data.project.description || "",
        language: (data.project.primary_language || "python") as LanguageKey,
        tags: ["Saved Project"],
        architectureRationale: data.project.architecture_plan?.rationale || "",
        files: loadedFiles,
        commits: [],
        steps: [],
      };
      setActiveProject(restored);
      setPersistedProjectId(data.project.id);
      const keys = Object.keys(loadedFiles);
      setOpenTabs(keys.slice(0, 4));
      setActiveTabFile(keys[0] || "");
      setAgentMode("edit");
      setDirtyFiles({});
      setSaveNotice(`Loaded: ${data.project.title}`);
      setTimeout(() => setSaveNotice(null), 2500);
    } catch {
      // ignore
    }
  };

  const handlePersistWorkspaceChanges = async () => {
    if (!activeProject || !persistedProjectId) {
      setSaveNotice("Saved locally ✓");
      setDirtyFiles({});
      setTimeout(() => setSaveNotice(null), 1800);
      return;
    }

    try {
      await fetch("/api/project-hub/projects", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: persistedProjectId,
          title: activeProject.title,
          files: Object.fromEntries(
            Object.entries(activeProject.files).map(([k, v]) => [
              k,
              { content: v.content, language: v.language },
            ])
          ),
        }),
      });
      setDirtyFiles({});
      setSaveNotice("Synced to Cloud Project DB ✓");
      loadSavedProjects();
    } catch {
      setSaveNotice("Local save complete");
    }
    setTimeout(() => setSaveNotice(null), 2200);
  };

  const handleRenameProject = async () => {
    if (!activeProject || !renameProjectInput.trim()) return;
    const nextTitle = renameProjectInput.trim();
    setActiveProject((prev) => (prev ? { ...prev, title: nextTitle } : null));
    setRenameProjectOpen(false);
    if (persistedProjectId) {
      await fetch("/api/project-hub/projects", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId: persistedProjectId, title: nextTitle }),
      });
      loadSavedProjects();
    }
  };

  const handleDeleteSavedProject = async (proj: SavedProjectMeta) => {
    await fetch(`/api/project-hub/projects?projectId=${proj.id}`, { method: "DELETE" });
    setSavedProjects((prev) => prev.filter((p) => p.id !== proj.id));
    if (persistedProjectId === proj.id) {
      setPersistedProjectId(null);
    }
    setDeleteConfirmProject(null);
  };

  const handleOpenFile = (filename: string) => {
    if (!openTabs.includes(filename)) {
      setOpenTabs((prev) => [...prev, filename]);
    }
    setActiveTabFile(filename);
  };

  const handleCloseTab = (filename: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const remaining = openTabs.filter((t) => t !== filename);
    setOpenTabs(remaining);
    if (activeTabFile === filename) {
      setActiveTabFile(remaining[remaining.length - 1] || "");
    }
  };

  const handleCodeChange = (newCode: string) => {
    if (!activeProject || !activeTabFile) return;
    setActiveProject((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        files: {
          ...prev.files,
          [activeTabFile]: {
            ...prev.files[activeTabFile],
            content: newCode,
            size: newCode.length,
          },
        },
      };
    });
    setDirtyFiles((prev) => ({ ...prev, [activeTabFile]: true }));
  };

  const handleCreateNewFile = () => {
    if (!newFileNameInput.trim() || !activeProject) return;
    const cleanName = newFileNameInput.trim();
    setActiveProject((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        files: {
          ...prev.files,
          [cleanName]: {
            name: cleanName,
            language: activeProject.language,
            content: `// ${cleanName}\n`,
            size: cleanName.length + 4,
          },
        },
      };
    });
    handleOpenFile(cleanName);
    setNewFileNameInput("");
    setNewFileModalOpen(false);
  };

  const handleRenameFile = () => {
    if (!renameTarget || !renameValue.trim() || !activeProject) return;
    const nextPath = renameValue.trim();
    if (nextPath === renameTarget) {
      setRenameTarget(null);
      return;
    }
    setActiveProject((prev) => {
      if (!prev) return null;
      const nextFiles = { ...prev.files };
      const oldObj = nextFiles[renameTarget];
      if (!oldObj) return prev;
      delete nextFiles[renameTarget];
      nextFiles[nextPath] = { ...oldObj, name: nextPath };
      return { ...prev, files: nextFiles };
    });
    setOpenTabs((prev) => prev.map((t) => (t === renameTarget ? nextPath : t)));
    if (activeTabFile === renameTarget) setActiveTabFile(nextPath);
    setRenameTarget(null);
  };

  const handleDeleteFile = (filename: string) => {
    if (!activeProject) return;
    if (confirm(`Delete ${filename}?`)) {
      setActiveProject((prev) => {
        if (!prev) return null;
        const newFiles = { ...prev.files };
        delete newFiles[filename];
        return { ...prev, files: newFiles };
      });
      handleCloseTab(filename);
    }
  };

  // Real isolated sandbox execution
  const handleRunInSandbox = async (overrideCmd?: string) => {
    if (!activeProject) return;
    setShowBottomPanel(true);
    setIsRunning(true);

    const fileMap: Record<string, string> = {};
    for (const [k, f] of Object.entries(activeProject.files)) {
      fileMap[k] = f.content;
    }

    const keys = Object.keys(activeProject.files);
    const preferredEntry =
      (activeTabFile && /\.(c|py|js|java|sql|sh)$/.test(activeTabFile) ? activeTabFile : undefined) ||
      keys.find((k) => k === "src/main.c" || k === "main.c" || k === "main.py" || k === "index.js") ||
      keys.find((k) => /\.(c|py|js|java|sql)$/.test(k));

    const langToRun: "c" | "python" | "javascript" | "java" | "sql" | "bash" = overrideCmd
      ? "bash"
      : preferredEntry?.endsWith(".c")
      ? "c"
      : preferredEntry?.endsWith(".py")
      ? "python"
      : preferredEntry?.endsWith(".java")
      ? "java"
      : preferredEntry?.endsWith(".sql")
      ? "sql"
      : preferredEntry?.endsWith(".js")
      ? "javascript"
      : activeProject.language === "c" || activeProject.language === "python" || activeProject.language === "javascript"
      ? activeProject.language
      : "python";

    const labelCmd = overrideCmd || `sandbox-run ${preferredEntry || langToRun}`;
    setTerminalHistory((prev) => [
      ...prev,
      { type: "input", text: labelCmd },
      { type: "system", text: `Running in isolated tempfs sandbox (${langToRun})...` },
    ]);

    try {
      const res = await fetch("/api/terminal/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language: langToRun,
          code: overrideCmd || (preferredEntry ? activeProject.files[preferredEntry]?.content : "") || "",
          files: fileMap,
          entryFile: overrideCmd ? undefined : preferredEntry,
        }),
      });
      const data = await res.json();

      if (data.stdout) {
        setTerminalHistory((prev) => [...prev, { type: "output", text: data.stdout }]);
      }
      if (data.stderr) {
        setTerminalHistory((prev) => [...prev, { type: "error", text: data.stderr }]);
        setLastDiagnostics(data.stderr);
        setActiveBottomTab("problems");
      } else {
        setLastDiagnostics("");
      }
      setTerminalHistory((prev) => [
        ...prev,
        {
          type: data.success ? "system" : "error",
          text: `[${data.compiler || langToRun}] Exit code ${data.exitCode ?? 0} in ${data.executionTimeMs ?? 0}ms`,
        },
      ]);

      const staticVal = validateProjectCode(activeProject.files, activeProject.language);
      setValidationResult({
        ...staticVal,
        passed: Boolean(data.success),
        testOutput: data.stdout || data.stderr || staticVal.testOutput,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Sandbox execution failed.";
      setTerminalHistory((prev) => [...prev, { type: "error", text: msg }]);
      setLastDiagnostics(msg);
    } finally {
      setIsRunning(false);
    }
  };

  // Pre-execution Cost Estimation before project generation
  const requestAgentAction = async (
    promptText: string,
    modeOverride?: "plan" | "create" | "edit" | "debug" | "ask",
    languageOverride?: LanguageKey
  ) => {
    const cleanPrompt = promptText.trim();
    if (!cleanPrompt || isGenerating) return;
    const modeToRun = modeOverride || agentMode;

    if (modeToRun === "create") {
      try {
        const res = await fetch("/api/credits/estimate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            actionType: "project_generate",
            prompt: cleanPrompt,
            preferredModelId: selectedModel || undefined,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          setPendingEstimate({
            prompt: cleanPrompt,
            mode: "create",
            language: languageOverride,
            estimatedCredits: data.estimate.estimatedCredits,
            minCredits: data.estimate.minCredits,
            maxCredits: data.estimate.maxCredits,
            explanation: data.estimate.explanation,
            balance: data.wallet.balance,
            canAfford: data.canAfford,
          });
          return;
        }
      } catch {
        // Proceed cleanly if unauthenticated or estimate unavailable
      }
    }

    await executeAgentAction(cleanPrompt, modeToRun, languageOverride);
  };

  const cancelAgentRun = () => {
    if (agentAbortRef.current) {
      agentAbortRef.current.abort();
      agentAbortRef.current = null;
    }
  };

  const executeAgentAction = async (
    promptText: string,
    modeToRun: "plan" | "create" | "edit" | "debug" | "ask",
    languageOverride?: LanguageKey
  ) => {
    setPendingEstimate(null);
    setIsGenerating(true);
    setAgentPrompt("");

    const controller = new AbortController();
    agentAbortRef.current = controller;

    const userEntry: AgentChatEntry = {
      id: `u-${Date.now()}`,
      role: "user",
      text: `[${modeToRun.toUpperCase()}] ${promptText}`,
    };
    setAgentHistory((prev) => [...prev, userEntry]);

    try {
      const operationId = `project:${modeToRun}:${Date.now()}:${Math.random().toString(36).slice(2, 7)}`;
      const res = await fetch("/api/agentkit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          prompt: promptText,
          mode: modeToRun,
          language: languageOverride || activeProject?.language,
          model: selectedModel || undefined,
          projectId: modeToRun === "create" ? undefined : persistedProjectId || undefined,
          operationId,
          existingFiles: modeToRun === "create" ? undefined : activeProject?.files,
          diagnosticContext: modeToRun === "debug" || modeToRun === "ask" ? lastDiagnostics : undefined,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setAgentHistory((prev) => [
          ...prev,
          {
            id: `a-err-${Date.now()}`,
            role: "agent",
            text:
              data.code === "INSUFFICIENT_CREDITS"
                ? `Insufficient CG Points (${data.balance} available, ${data.required} needed). Visit Subscription & CG Points to get more.`
                : data.error || "Agent operation stopped safely.",
          },
        ]);
        return;
      }

      if (typeof data.remainingCredits === "number") {
        setCreditBalance(data.remainingCredits);
      }

      if (modeToRun === "plan" && data.plan) {
        setAgentHistory((prev) => [
          ...prev,
          {
            id: `a-plan-${Date.now()}`,
            role: "agent",
            text: `Development Plan ready for "${data.plan.title}". Review the architecture and approve to build.`,
            steps: data.steps,
            creditsCharged: data.creditsCharged,
            plan: data.plan,
            planPrompt: promptText,
          },
        ]);
        return;
      }

      if (modeToRun === "ask") {
        setAgentHistory((prev) => [
          ...prev,
          {
            id: `a-ask-${Date.now()}`,
            role: "agent",
            text: data.reply || "No answer returned.",
            steps: data.steps,
            creditsCharged: data.creditsCharged,
          },
        ]);
        return;
      }

      if (modeToRun === "create") {
        const built: AgentKitBuildResult = {
          id: data.projectId || `proj-${Date.now()}`,
          title: data.title,
          description: data.description,
          language: data.language,
          tags: data.tags || [],
          architectureRationale: data.architectureRationale || "",
          files: data.files,
          commits: data.commits || [],
          steps: data.steps || [],
          validation: data.validation,
        };
        setActiveProject(built);
        if (data.projectId) setPersistedProjectId(data.projectId);
        const fnames = Object.keys(data.files || {});
        setOpenTabs(fnames.slice(0, 4));
        setActiveTabFile(fnames[0] || "");
        setValidationResult(data.validation || null);
        setDirtyFiles({});
        setAgentMode("edit");
        loadSavedProjects();
      } else if (data.files && activeProject) {
        setActiveProject({
          ...activeProject,
          files: data.files,
        });
        if (data.validation) setValidationResult(data.validation);
        if (Array.isArray(data.changedFiles) && data.changedFiles.length > 0) {
          const firstChanged = data.changedFiles.find((p: string) => !p.startsWith("deleted:"));
          if (firstChanged) handleOpenFile(firstChanged);
        }
      }

      if (data.sandboxCheck) {
        if (!data.sandboxCheck.ok && data.sandboxCheck.stderr) {
          setLastDiagnostics(data.sandboxCheck.stderr);
        } else {
          setLastDiagnostics("");
        }
      }

      setAgentHistory((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "agent",
          text:
            data.agentReport ||
            data.architectureRationale ||
            `Completed ${modeToRun} using ${data.model || "CampusGrow Agent"}.`,
          steps: data.steps,
          changedFiles: data.changedFiles,
          creditsCharged: data.creditsCharged,
        },
      ]);
    } catch (err) {
      const isAbort = err instanceof DOMException && err.name === "AbortError";
      setAgentHistory((prev) => [
        ...prev,
        {
          id: `a-err-${Date.now()}`,
          role: "agent",
          text: isAbort
            ? "Agent run cancelled by user."
            : err instanceof Error
            ? err.message
            : "Agent request failed. Any deducted CG Points were refunded.",
        },
      ]);
    } finally {
      agentAbortRef.current = null;
      setIsGenerating(false);
    }
  };

  const handleCaptureSnapshot = () => {
    if (!activeProject) return;
    const label = `Checkpoint ${snapshots.length + 1}`;
    const snap: ProjectSnapshot = {
      id: `snap_${Date.now()}`,
      timestamp: new Date().toLocaleTimeString(),
      name: label,
      files: JSON.parse(JSON.stringify(activeProject.files)),
    };
    setSnapshots((prev) => [snap, ...prev]);
    if (persistedProjectId) {
      void fetch("/api/project-hub/memory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "snapshot",
          projectId: persistedProjectId,
          label,
          files: activeProject.files,
        }),
      }).catch(() => {});
    }
    setSaveNotice("Snapshot saved ✓");
    setTimeout(() => setSaveNotice(null), 1800);
  };

  const handleExportProject = () => {
    if (!activeProject) return;
    const bundle = buildSecretFreeExportBundle(activeProject.title, activeProject.files);
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${activeProject.title.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "campusgrow-project"}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setSaveNotice("Secret-free bundle exported ✓");
    setTimeout(() => setSaveNotice(null), 2000);
  };

  const handleRollback = (snap: ProjectSnapshot) => {
    if (!activeProject) return;
    setActiveProject({ ...activeProject, files: JSON.parse(JSON.stringify(snap.files)) });
    setDirtyFiles({});
    setShowSnapshotModal(false);
  };

  const handleTerminalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = terminalInput.trim();
    if (!cmd) return;
    setTerminalInput("");

    if (cmd === "clear") {
      setTerminalHistory([]);
      return;
    }
    if (cmd === "ls") {
      setTerminalHistory((prev) => [
        ...prev,
        { type: "input", text: cmd },
        { type: "output", text: Object.keys(activeProject?.files || {}).join("  ") },
      ]);
      return;
    }
    if (cmd === "run" || cmd === "test") {
      handleRunInSandbox();
      return;
    }
    handleRunInSandbox(cmd);
  };

  const organizeFiles = (files: Record<string, ProjectFile>) => {
    const folders: Record<string, string[]> = {};
    const rootFiles: string[] = [];
    for (const fileName of Object.keys(files)) {
      if (fileName.includes("/")) {
        const [folder, ...rest] = fileName.split("/");
        if (!folders[folder]) folders[folder] = [];
        folders[folder].push(rest.join("/"));
      } else {
        rootFiles.push(fileName);
      }
    }
    return { folders, rootFiles };
  };

  const fileHierarchy = activeProject
    ? organizeFiles(activeProject.files)
    : { folders: {}, rootFiles: [] };
  const activeFileObj = activeProject && activeTabFile ? activeProject.files[activeTabFile] : null;
  const activeFileContent = activeFileObj ? activeFileObj.content : "";
  const linesCount = activeFileContent ? activeFileContent.split("\n").length : 0;
  const activeFileBadge = activeTabFile
    ? getFileLanguageBadge(activeTabFile)
    : { label: "Text", icon: "📄" };

  // Build multi-file HTML/CSS/JS preview document if project contains HTML
  const previewHtml = activeProject ? buildMultiFilePreviewHtml(activeProject.files) : null;

  return (
    <div className="h-screen w-screen bg-[#F8FAFC] dark:bg-[#090F0D] text-[#102B24] dark:text-slate-100 flex flex-col overflow-hidden font-sans">
      {/* ── Top IDE Header ── */}
      <header className="h-11 bg-white dark:bg-slate-950 border-b border-slate-200 dark:border-white/10 px-3 flex items-center justify-between shrink-0 text-xs z-20">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link href="/dashboard" className="flex items-center gap-2 hover:opacity-80 shrink-0">
            <span className="relative flex h-6 w-6 items-center justify-center rounded-md overflow-hidden border border-emerald-400/50 bg-emerald-50">
              <Image src="/campusgrow-icon.png" alt="CampusGrow" fill unoptimized className="object-cover" />
            </span>
            <span className="font-black tracking-tight hidden sm:inline">Project Hub IDE</span>
          </Link>

          <span className="text-slate-300 dark:text-slate-700">|</span>

          <button
            type="button"
            onClick={() => {
              setRenameProjectInput(activeProject?.title || "");
              setRenameProjectOpen(true);
            }}
            className="font-bold bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-white/10 px-2.5 py-1 rounded-lg truncate max-w-[200px] sm:max-w-xs hover:border-[#16865A] cursor-pointer"
            title="Click to rename project"
          >
            {activeProject?.title || "Untitled Project"} ✎
          </button>

          {saveNotice && (
            <span className="text-[11px] font-bold text-[#16865A] dark:text-emerald-400">
              {saveNotice}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {creditBalance !== null && (
            <Link
              href="/subscription"
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-700/40 text-[11px] font-bold text-[#0B7650] dark:text-emerald-300"
            >
              <CGPointsIcon className="w-3.5 h-3.5" />
              <span>{creditBalance}/{creditAllowance} CG Points</span>
            </Link>
          )}
          <Link href="/profile" title={profile?.name || "Student Profile"} className="hidden md:inline-flex">
            <StudentAvatar
              name={profile?.name || "Student"}
              avatarUrl={profile?.avatar_url}
              avatarType={profile?.avatar_type}
              sizeClass="h-7 w-7"
              textClass="text-[10px]"
            />
          </Link>

          <button
            type="button"
            onClick={() => handleRunInSandbox()}
            disabled={isRunning}
            className="px-3 py-1 rounded-lg bg-[#16865A] hover:bg-[#0B7650] text-white font-bold transition cursor-pointer disabled:opacity-50"
          >
            {isRunning ? "Running..." : "▶ Run Sandbox"}
          </button>

          <button
            type="button"
            onClick={handlePersistWorkspaceChanges}
            className="hidden sm:inline-flex px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-white/10 font-bold hover:border-[#16865A] cursor-pointer"
          >
            💾 Save
          </button>

          <button
            type="button"
            onClick={handleExportProject}
            className="hidden md:inline-flex px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-white/10 font-bold hover:border-[#16865A] cursor-pointer"
            title="Export project source (secrets stripped)"
          >
            📦 Export
          </button>

          <button
            type="button"
            onClick={() => setShowAgentPanel(!showAgentPanel)}
            className={`px-2.5 py-1 rounded-lg font-bold border cursor-pointer transition ${
              showAgentPanel
                ? "bg-indigo-600 text-white border-indigo-600"
                : "bg-white dark:bg-slate-900 border-slate-200 dark:border-white/10"
            }`}
          >
            🤖 Agent
          </button>
        </div>
      </header>

      {/* ── Main IDE Body ── */}
      <div className="flex-1 flex overflow-hidden min-h-0">
        {/* Activity Bar */}
        <aside className="w-11 bg-slate-100 dark:bg-slate-900 border-r border-slate-200 dark:border-white/10 flex flex-col items-center py-2.5 gap-2.5 shrink-0">
          {[
            { id: "explorer", icon: "📁", title: "File Explorer" },
            { id: "search", icon: "🔍", title: "Search Files" },
            { id: "projects", icon: "🗂️", title: "My Saved Projects" },
            { id: "git", icon: "🌿", title: "Snapshots & History" },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (activeActivity === item.id && showPrimarySidebar) {
                  setShowPrimarySidebar(false);
                } else {
                  setActiveActivity(item.id as ActivityTab);
                  setShowPrimarySidebar(true);
                }
              }}
              title={item.title}
              className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm cursor-pointer transition ${
                activeActivity === item.id && showPrimarySidebar
                  ? "bg-white dark:bg-slate-800 shadow-xs border border-emerald-400/50"
                  : "opacity-70 hover:opacity-100"
              }`}
            >
              {item.icon}
            </button>
          ))}
        </aside>

        {/* Left Sidebar */}
        {showPrimarySidebar && (
          <aside className="w-60 bg-white dark:bg-slate-950 border-r border-slate-200 dark:border-white/10 flex flex-col shrink-0 overflow-hidden">
            <div className="h-9 px-3 border-b border-slate-200 dark:border-white/10 flex items-center justify-between text-[11px] font-black uppercase tracking-wider text-slate-500">
              <span>{activeActivity}</span>
              {activeActivity === "explorer" && (
                <button
                  type="button"
                  onClick={() => setNewFileModalOpen(true)}
                  className="text-xs px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950 text-[#16865A] font-bold cursor-pointer"
                  title="New File"
                >
                  ＋ File
                </button>
              )}
            </div>

            {activeActivity === "explorer" && (
              <div className="flex-1 overflow-y-auto p-2 space-y-1 font-mono text-xs">
                {Object.entries(fileHierarchy.folders).map(([folder, fnames]) => {
                  const open = expandedFolders[folder] ?? true;
                  return (
                    <div key={folder}>
                      <div
                        onClick={() =>
                          setExpandedFolders((prev) => ({ ...prev, [folder]: !open }))
                        }
                        className="px-2 py-1 rounded hover:bg-slate-100 dark:hover:bg-white/5 font-bold cursor-pointer flex items-center gap-1.5"
                      >
                        <span>{open ? "▾" : "▸"}</span>
                        <span>📁 {folder}</span>
                      </div>
                      {open && (
                        <div className="ml-3 pl-2 border-l border-slate-200 dark:border-white/10 space-y-0.5">
                          {fnames.map((fn) => {
                            const fullPath = `${folder}/${fn}`;
                            const active = activeTabFile === fullPath;
                            return (
                              <div
                                key={fullPath}
                                onClick={() => handleOpenFile(fullPath)}
                                className={`group px-2 py-1 rounded flex items-center justify-between cursor-pointer ${
                                  active
                                    ? "bg-emerald-50 dark:bg-emerald-950/60 text-[#16865A] dark:text-emerald-300 font-bold"
                                    : "hover:bg-slate-100 dark:hover:bg-white/5"
                                }`}
                              >
                                <span className="truncate">
                                  {getFileLanguageBadge(fn).icon} {fn}
                                  {dirtyFiles[fullPath] ? " ●" : ""}
                                </span>
                                <span className="hidden group-hover:flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setRenameTarget(fullPath);
                                      setRenameValue(fullPath);
                                    }}
                                    title="Rename"
                                    className="text-[10px] hover:text-emerald-600 cursor-pointer"
                                  >
                                    ✎
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDeleteFile(fullPath);
                                    }}
                                    title="Delete"
                                    className="text-[10px] hover:text-rose-600 cursor-pointer"
                                  >
                                    ✕
                                  </button>
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}

                {fileHierarchy.rootFiles.map((rf) => {
                  const active = activeTabFile === rf;
                  return (
                    <div
                      key={rf}
                      onClick={() => handleOpenFile(rf)}
                      className={`group px-2 py-1 rounded flex items-center justify-between cursor-pointer ${
                        active
                          ? "bg-emerald-50 dark:bg-emerald-950/60 text-[#16865A] dark:text-emerald-300 font-bold"
                          : "hover:bg-slate-100 dark:hover:bg-white/5"
                      }`}
                    >
                      <span className="truncate">
                        {getFileLanguageBadge(rf).icon} {rf}
                        {dirtyFiles[rf] ? " ●" : ""}
                      </span>
                      <span className="hidden group-hover:flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setRenameTarget(rf);
                            setRenameValue(rf);
                          }}
                          title="Rename"
                          className="text-[10px] hover:text-emerald-600 cursor-pointer"
                        >
                          ✎
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteFile(rf);
                          }}
                          title="Delete"
                          className="text-[10px] hover:text-rose-600 cursor-pointer"
                        >
                          ✕
                        </button>
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {activeActivity === "search" && (
              <div className="p-3 space-y-2 flex-1 overflow-y-auto text-xs">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search files & code..."
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-900"
                />
                {searchQuery.trim() &&
                  Object.entries(activeProject?.files || {})
                    .filter(
                      ([fn, d]) =>
                        fn.toLowerCase().includes(searchQuery.toLowerCase()) ||
                        d.content.toLowerCase().includes(searchQuery.toLowerCase())
                    )
                    .map(([fn]) => (
                      <div
                        key={fn}
                        onClick={() => handleOpenFile(fn)}
                        className="p-1.5 rounded hover:bg-emerald-50 dark:hover:bg-white/5 cursor-pointer font-mono text-[11px]"
                      >
                        📄 {fn}
                      </div>
                    ))}
              </div>
            )}

            {activeActivity === "projects" && (
              <div className="p-3 space-y-2 flex-1 overflow-y-auto text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setAgentMode("create");
                    setShowAgentPanel(true);
                  }}
                  className="w-full py-2 rounded-lg bg-[#16865A] text-white font-bold cursor-pointer"
                >
                  ＋ New AI Project
                </button>
                {savedProjects.length === 0 ? (
                  <p className="text-[11px] text-slate-400 pt-2">
                    Generated projects save here automatically for your account.
                  </p>
                ) : (
                  savedProjects.map((p) => (
                    <div
                      key={p.id}
                      className={`p-2.5 rounded-xl border transition cursor-pointer ${
                        persistedProjectId === p.id
                          ? "border-[#16865A] bg-emerald-50/50 dark:bg-emerald-950/30"
                          : "border-slate-200 dark:border-white/10 hover:border-[#16865A]"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-1">
                        <button
                          type="button"
                          onClick={() => handleOpenSavedProject(p)}
                          className="text-left font-bold truncate flex-1 cursor-pointer"
                        >
                          {p.title}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmProject(p)}
                          className="text-slate-400 hover:text-rose-500 text-[11px] cursor-pointer"
                          title="Delete project"
                        >
                          🗑️
                        </button>
                      </div>
                      <p className="text-[10px] text-slate-500 mt-0.5">
                        {p.primary_language.toUpperCase()} • {p.credits_spent} cr • {p.status}
                      </p>
                    </div>
                  ))
                )}
              </div>
            )}

            {activeActivity === "git" && (
              <div className="p-3 space-y-3 flex-1 overflow-y-auto text-xs">
                <button
                  type="button"
                  onClick={handleCaptureSnapshot}
                  className="w-full py-2 rounded-lg border border-slate-200 dark:border-white/15 font-bold hover:border-[#16865A] cursor-pointer"
                >
                  📸 Capture Snapshot
                </button>
                <button
                  type="button"
                  onClick={() => setShowSnapshotModal(true)}
                  className="w-full py-2 rounded-lg bg-slate-100 dark:bg-slate-900 font-bold cursor-pointer"
                >
                  ↺ History ({snapshots.length})
                </button>
              </div>
            )}
          </aside>
        )}

        {/* Center Editor + Bottom Terminal/Diagnostics/Preview */}
        <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
          {/* File Tabs */}
          <div className="h-9 bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-white/10 flex items-center overflow-x-auto shrink-0">
            {openTabs.map((tab) => {
              const active = activeTabFile === tab;
              return (
                <div
                  key={tab}
                  onClick={() => setActiveTabFile(tab)}
                  className={`h-full px-3 flex items-center gap-2 border-r border-slate-200 dark:border-white/10 text-xs font-mono cursor-pointer shrink-0 ${
                    active
                      ? "bg-white dark:bg-slate-950 font-bold text-[#16865A] dark:text-emerald-300 border-t-2 border-t-[#16865A]"
                      : "text-slate-500 hover:bg-white/60 dark:hover:bg-white/5"
                  }`}
                >
                  <span>{getFileLanguageBadge(tab).icon}</span>
                  <span>{tab}</span>
                  {dirtyFiles[tab] && <span className="text-amber-500">●</span>}
                  <button
                    type="button"
                    onClick={(e) => handleCloseTab(tab, e)}
                    className="text-slate-400 hover:text-rose-500 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
              );
            })}
          </div>

          {/* Code Editor */}
          <div className="flex-1 flex bg-white dark:bg-[#0B1117] overflow-hidden min-h-0">
            {activeTabFile ? (
              <>
                <div className="w-12 py-3 pr-2 bg-slate-50 dark:bg-slate-950 border-r border-slate-200 dark:border-white/5 text-right font-mono text-[11px] text-slate-400 select-none overflow-hidden">
                  {Array.from({ length: Math.max(1, linesCount) }).map((_, i) => (
                    <div key={i} className="leading-6">
                      {i + 1}
                    </div>
                  ))}
                </div>
                <textarea
                  value={activeFileContent}
                  onChange={(e) => handleCodeChange(e.target.value)}
                  onKeyUp={(e) => {
                    const el = e.currentTarget;
                    const textUpTo = el.value.slice(0, el.selectionStart);
                    const lines = textUpTo.split("\n");
                    setCursorPosition({
                      line: lines.length,
                      col: lines[lines.length - 1].length + 1,
                    });
                  }}
                  spellCheck={false}
                  className="flex-1 p-3 bg-transparent font-mono text-xs leading-6 text-[#102B24] dark:text-sky-100 focus:outline-none resize-none overflow-auto"
                />
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-xs text-slate-400">
                Select a file from Explorer or ask the Autonomous AI Agent to build a project.
              </div>
            )}
          </div>

          {/* Bottom Panel: Terminal, Output, Problems, Live Preview */}
          {showBottomPanel && (
            <div className="h-56 border-t border-slate-200 dark:border-white/10 bg-white dark:bg-slate-950 flex flex-col shrink-0">
              <div className="h-8 px-3 border-b border-slate-200 dark:border-white/10 flex items-center justify-between text-[11px] font-bold">
                <div className="flex items-center gap-4">
                  {(["terminal", "output", "problems", "preview"] as BottomPanelTab[]).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setActiveBottomTab(tab)}
                      className={`uppercase py-1 border-b-2 cursor-pointer transition ${
                        activeBottomTab === tab
                          ? "border-[#16865A] text-[#16865A] dark:text-emerald-300"
                          : "border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white"
                      }`}
                    >
                      {tab === "problems" && lastDiagnostics ? "PROBLEMS (1)" : tab}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2 text-slate-400">
                  {lastDiagnostics && (
                    <button
                      type="button"
                      onClick={() => {
                        setAgentMode("debug");
                        setShowAgentPanel(true);
                        requestAgentAction("Diagnose and fix the sandbox error", "debug");
                      }}
                      className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-bold cursor-pointer"
                    >
                      🩺 Auto-Fix with Agent
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowBottomPanel(false)}
                    className="hover:text-slate-800 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
              </div>

              {activeBottomTab === "terminal" && (
                <div className="flex-1 p-3 overflow-y-auto font-mono text-xs bg-slate-50 dark:bg-[#080D12]">
                  {terminalHistory.map((item, idx) => (
                    <div key={idx} className="mb-1">
                      {item.type === "input" && (
                        <div>
                          <span className="text-[#16865A] font-bold">$ </span>
                          <span className="font-bold">{item.text}</span>
                        </div>
                      )}
                      {item.type === "output" && (
                        <pre className="whitespace-pre-wrap">{item.text}</pre>
                      )}
                      {item.type === "system" && (
                        <p className="text-slate-500">{item.text}</p>
                      )}
                      {item.type === "error" && (
                        <pre className="whitespace-pre-wrap text-rose-500 font-semibold">{item.text}</pre>
                      )}
                    </div>
                  ))}
                  <form onSubmit={handleTerminalSubmit} className="flex items-center gap-1.5 mt-1">
                    <span className="text-[#16865A] font-bold">$</span>
                    <input
                      type="text"
                      value={terminalInput}
                      onChange={(e) => setTerminalInput(e.target.value)}
                      placeholder="Type 'run', 'test', 'ls', or 'clear'..."
                      className="flex-1 bg-transparent focus:outline-none"
                    />
                  </form>
                  <div ref={terminalBottomRef} />
                </div>
              )}

              {activeBottomTab === "output" && (
                <div className="flex-1 p-3 overflow-y-auto font-mono text-xs bg-slate-50 dark:bg-[#080D12]">
                  <pre className="whitespace-pre-wrap">
                    {validationResult?.testOutput || "Click 'Run Sandbox' to compile & execute workspace."}
                  </pre>
                </div>
              )}

              {activeBottomTab === "problems" && (
                <div className="flex-1 p-3 overflow-y-auto text-xs bg-slate-50 dark:bg-[#080D12]">
                  {lastDiagnostics ? (
                    <pre className="text-rose-600 font-mono whitespace-pre-wrap">{lastDiagnostics}</pre>
                  ) : (
                    <p className="text-emerald-700 dark:text-emerald-400 font-bold">
                      ✓ No compiler or runtime diagnostics reported.
                    </p>
                  )}
                </div>
              )}

              {activeBottomTab === "preview" && (
                <div className="flex-1 overflow-auto bg-white dark:bg-slate-900 p-3">
                  {previewHtml ? (
                    <iframe
                      title="Live Sandbox Preview"
                      sandbox="allow-scripts"
                      srcDoc={previewHtml}
                      className="w-full h-full border border-slate-200 rounded-xl bg-white"
                    />
                  ) : activeFileObj && activeTabFile.endsWith(".md") ? (
                    <div className="prose prose-sm dark:prose-invert max-w-none">
                      <ReactMarkdown>{activeFileContent}</ReactMarkdown>
                    </div>
                  ) : (
                    <div className="text-xs text-slate-500 space-y-2">
                      <p className="font-bold text-[#102B24] dark:text-white">
                        Live Workspace Preview ({activeProject?.title})
                      </p>
                      <p>
                        Open an `.html` or `.md` file (or generate a full-stack web app) to view interactive rendered preview, or inspect live stdout in Terminal.
                      </p>
                      {activeProject?.files["README.md"] && (
                        <div className="p-3 rounded-xl border border-slate-200 dark:border-white/10 prose prose-xs dark:prose-invert max-w-none">
                          <ReactMarkdown>{activeProject.files["README.md"].content}</ReactMarkdown>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </main>

        {/* Right Autonomous IDE Agent Panel */}
        {showAgentPanel && (
          <aside className="w-80 lg:w-96 border-l border-slate-200 dark:border-white/10 bg-white dark:bg-slate-950 flex flex-col shrink-0">
            <div className="p-3 border-b border-slate-200 dark:border-white/10 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-[#16865A] dark:text-emerald-400">
                  🤖 Autonomous IDE Agent
                </span>
                <select
                  value={selectedModel}
                  onChange={(e) => setSelectedModel(e.target.value)}
                  className="text-[11px] font-bold px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-white/10 max-w-[175px]"
                >
                  {models.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <div className="grid grid-cols-3 gap-1 bg-slate-100 dark:bg-slate-900 p-1 rounded-xl text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setAgentMode("plan")}
                    className={`py-1 rounded-lg cursor-pointer transition ${
                      agentMode === "plan"
                        ? "bg-[#16865A] text-white"
                        : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    PLAN
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (agentMode === "plan" || agentMode === "ask") {
                        setAgentMode("create");
                      }
                    }}
                    className={`py-1 rounded-lg cursor-pointer transition ${
                      agentMode === "create" || agentMode === "edit" || agentMode === "debug"
                        ? "bg-[#16865A] text-white"
                        : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    AGENT
                  </button>
                  <button
                    type="button"
                    onClick={() => setAgentMode("ask")}
                    className={`py-1 rounded-lg cursor-pointer transition ${
                      agentMode === "ask"
                        ? "bg-[#16865A] text-white"
                        : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    ASK
                  </button>
                </div>

                {(agentMode === "create" || agentMode === "edit" || agentMode === "debug") && (
                  <div className="grid grid-cols-3 gap-1 bg-slate-50 dark:bg-slate-950 p-1 rounded-lg text-[10px] font-bold border border-slate-200 dark:border-white/10">
                    {(["create", "edit", "debug"] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setAgentMode(m)}
                        className={`py-1 rounded-md uppercase cursor-pointer transition ${
                          agentMode === m
                            ? "bg-emerald-100 text-[#0B7650] dark:bg-emerald-950 dark:text-emerald-300"
                            : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-3 text-xs">
              {agentHistory.length === 0 ? (
                <div className="space-y-3">
                  <div className="p-3 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/40 space-y-1.5">
                    <p className="font-bold text-[#0B7650] dark:text-emerald-300">
                      Single-Prompt Project Development &amp; Follow-Up Edits
                    </p>
                    <p className="text-[11px] text-[#557267] dark:text-slate-400 leading-relaxed">
                      Switch between <strong>CREATE</strong> (build a complete project from one prompt), <strong>EDIT</strong> (modify existing workspace files cleanly), and <strong>DEBUG</strong> (diagnose errors &amp; patch).
                    </p>
                  </div>

                  <p className="text-[10px] font-black uppercase text-slate-400">
                    Try a Quick Prompt:
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      requestAgentAction(
                        "Build a modern expense management application with user authentication, transaction tracking, analytics dashboard, category management, responsive design and PostgreSQL database.",
                        "create",
                        "javascript"
                      )
                    }
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-white/10 hover:border-[#16865A] text-left text-[11px] font-semibold cursor-pointer"
                  >
                    💰 Full-Stack Expense Manager (Auth + Postgres + Analytics)
                  </button>

                  {AGENTKIT_BLUEPRINTS.slice(0, 3).map((bp, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() =>
                        requestAgentAction(
                          `Build ${bp.title}: ${bp.description}`,
                          "create",
                          bp.language
                        )
                      }
                      className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-white/10 hover:border-[#16865A] text-left text-[11px] font-semibold cursor-pointer"
                    >
                      {bp.title} ({bp.language.toUpperCase()})
                    </button>
                  ))}
                </div>
              ) : (
                agentHistory.map((item) => (
                  <div
                    key={item.id}
                    className={`p-3 rounded-2xl space-y-2 ${
                      item.role === "user"
                        ? "bg-[#16865A] text-white ml-6"
                        : "bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-white/10 mr-2"
                    }`}
                  >
                    <p className="leading-relaxed whitespace-pre-wrap">{item.text}</p>
                    {item.plan && (
                      <div className="p-3 rounded-xl bg-white dark:bg-slate-950 border border-emerald-200 dark:border-emerald-800/50 space-y-2.5 text-[11px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-extrabold text-[#0B7650] dark:text-emerald-300">
                            {item.plan.title}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                            ~{item.plan.estimatedCredits} CG Pts
                          </span>
                        </div>
                        <p className="text-slate-600 dark:text-slate-300">{item.plan.summary}</p>
                        <div>
                          <span className="font-bold text-slate-700 dark:text-slate-200 block">Stack &amp; Architecture:</span>
                          <p className="text-slate-500 dark:text-slate-400">
                            {item.plan.techStack.join(" · ")} — {item.plan.architecture}
                          </p>
                        </div>
                        {item.plan.fileStructure.length > 0 && (
                          <div>
                            <span className="font-bold text-slate-700 dark:text-slate-200 block">Planned Files:</span>
                            <p className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                              {item.plan.fileStructure.join(", ")}
                            </p>
                          </div>
                        )}
                        <div>
                          <span className="font-bold text-slate-700 dark:text-slate-200 block">Phases:</span>
                          <ul className="space-y-1 mt-1">
                            {item.plan.phases.map((ph) => (
                              <li key={ph.id} className="text-slate-600 dark:text-slate-300">
                                • <strong>{ph.title}:</strong> {ph.detail}
                              </li>
                            ))}
                          </ul>
                        </div>
                        {item.planPrompt && (
                          <button
                            type="button"
                            disabled={isGenerating}
                            onClick={() => {
                              setAgentMode("create");
                              void requestAgentAction(
                                item.planPrompt!,
                                "create",
                                item.plan!.recommendedLanguage
                              );
                            }}
                            className="w-full py-2 rounded-lg bg-[#16865A] hover:bg-[#0B7650] text-white font-extrabold text-[11px] cursor-pointer transition"
                          >
                            Approve &amp; Build Project →
                          </button>
                        )}
                      </div>
                    )}
                    {item.steps && item.steps.length > 0 && (
                      <div className="space-y-1 pt-1 border-t border-slate-200 dark:border-white/10 text-[11px]">
                        {item.steps.map((st, idx) => (
                          <div key={idx} className="flex items-start gap-1.5">
                            <span>{st.status === "completed" ? "✓" : "⚠️"}</span>
                            <div>
                              <span className="font-bold">{st.stage}: </span>
                              <span className="opacity-85">{st.detail}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    {item.changedFiles && item.changedFiles.length > 0 && (
                      <div className="text-[10px] font-mono text-emerald-700 dark:text-emerald-300">
                        Changed: {item.changedFiles.join(", ")}
                      </div>
                    )}
                    {typeof item.creditsCharged === "number" && (
                      <div className="text-[10px] opacity-70">
                        CG Points used: {item.creditsCharged}
                      </div>
                    )}
                  </div>
                ))
              )}
              {isGenerating && (
                <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/40 text-xs font-bold text-[#0B7650] dark:text-emerald-300 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full border-2 border-[#16865A] border-t-transparent animate-spin" />
                    <span>
                      {agentMode === "plan"
                        ? "Designing architecture plan..."
                        : agentMode === "ask"
                        ? "Inspecting workspace..."
                        : "Agent executing task..."}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={cancelAgentRun}
                    className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-extrabold cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
              <div ref={agentBottomRef} />
            </div>

            <div className="p-3 border-t border-slate-200 dark:border-white/10 space-y-2">
              <textarea
                rows={3}
                value={agentPrompt}
                onChange={(e) => setAgentPrompt(e.target.value)}
                placeholder={
                  agentMode === "plan"
                    ? "Describe your software idea to generate a reviewable plan..."
                    : agentMode === "ask"
                    ? "Ask about any file, bug, or architecture in this workspace..."
                    : agentMode === "create"
                    ? "Describe the app/system you want the IDE Agent to build..."
                    : agentMode === "edit"
                    ? "Describe a feature to add or change in the current project..."
                    : "Describe the error to diagnose & fix..."
                }
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-900 text-xs focus:outline-[#16865A] resize-none"
              />
              <button
                type="button"
                disabled={isGenerating || !agentPrompt.trim()}
                onClick={() => requestAgentAction(agentPrompt)}
                className="w-full py-2.5 rounded-xl bg-[#16865A] hover:bg-[#0B7650] disabled:opacity-40 text-white text-xs font-extrabold cursor-pointer transition"
              >
                {agentMode === "plan"
                  ? "Generate Development Plan →"
                  : agentMode === "ask"
                  ? "Ask Workspace Assistant →"
                  : agentMode === "create"
                  ? "Estimate & Build Project →"
                  : agentMode === "edit"
                  ? "Apply Targeted Edit →"
                  : "Diagnose & Repair →"}
              </button>
            </div>
          </aside>
        )}
      </div>

      {/* Status Footer */}
      <footer className="h-6 bg-[#16865A] text-white px-3 flex items-center justify-between shrink-0 text-[10px] font-mono">
        <div className="flex items-center gap-3">
          <span>🌿 {persistedProjectId ? "Cloud Synced" : "Workspace Ready"}</span>
          <span>
            Ln {cursorPosition.line}, Col {cursorPosition.col}
          </span>
        </div>
        <span>{activeFileBadge.label}</span>
      </footer>

      {/* Cost Estimation & Balance Confirmation Modal */}
      {pendingEstimate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/15 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-black text-[#102B24] dark:text-white inline-flex items-center gap-2">
              <CGPointsIcon className="w-4 h-4" />
              <span>Project Generation CG Points Estimate</span>
            </h3>
            <p className="text-xs text-[#557267] dark:text-slate-300 leading-relaxed">
              {pendingEstimate.explanation}
            </p>
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800 space-y-2 text-xs">
              <div className="flex justify-between">
                <span>Estimated CG Points:</span>
                <strong className="font-mono">{pendingEstimate.estimatedCredits} CG Points</strong>
              </div>
              <div className="flex justify-between">
                <span>Expected Range:</span>
                <span className="font-mono">
                  {pendingEstimate.minCredits}–{pendingEstimate.maxCredits} CG Points
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-200 dark:border-white/10 pt-2">
                <span>Available CG Points:</span>
                <strong
                  className={`font-mono ${
                    pendingEstimate.canAfford ? "text-emerald-600" : "text-rose-600"
                  }`}
                >
                  {pendingEstimate.balance} CG Points
                </strong>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingEstimate(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-white/15 cursor-pointer"
              >
                Cancel
              </button>
              {pendingEstimate.canAfford ? (
                <button
                  type="button"
                  onClick={() =>
                    executeAgentAction(
                      pendingEstimate.prompt,
                      pendingEstimate.mode,
                      pendingEstimate.language
                    )
                  }
                  className="px-4 py-2 rounded-xl text-xs font-extrabold bg-[#16865A] text-white cursor-pointer"
                >
                  Confirm &amp; Build →
                </button>
              ) : (
                <Link
                  href="/subscription"
                  className="px-4 py-2 rounded-xl text-xs font-extrabold bg-amber-500 text-slate-950"
                >
                  Upgrade CG Points →
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      {/* New File Modal */}
      {newFileModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-sm w-full p-5 space-y-3 shadow-xl">
            <h3 className="text-sm font-bold">Create New File</h3>
            <input
              type="text"
              autoFocus
              value={newFileNameInput}
              onChange={(e) => setNewFileNameInput(e.target.value)}
              placeholder="e.g. src/routes.js or db/schema.sql"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-800 text-xs font-mono"
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setNewFileModalOpen(false)} className="text-xs px-3 py-1.5">
                Cancel
              </button>
              <button
                onClick={handleCreateNewFile}
                className="text-xs px-3.5 py-1.5 rounded-lg bg-[#16865A] text-white font-bold"
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rename File Modal */}
      {renameTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-sm w-full p-5 space-y-3 shadow-xl">
            <h3 className="text-sm font-bold">Rename File</h3>
            <input
              type="text"
              autoFocus
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-800 text-xs font-mono"
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setRenameTarget(null)} className="text-xs px-3 py-1.5">
                Cancel
              </button>
              <button
                onClick={handleRenameFile}
                className="text-xs px-3.5 py-1.5 rounded-lg bg-[#16865A] text-white font-bold"
              >
                Rename
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rename Project Modal */}
      {renameProjectOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-sm w-full p-5 space-y-3 shadow-xl">
            <h3 className="text-sm font-bold">Rename Project</h3>
            <input
              type="text"
              autoFocus
              value={renameProjectInput}
              onChange={(e) => setRenameProjectInput(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-800 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setRenameProjectOpen(false)} className="text-xs px-3 py-1.5">
                Cancel
              </button>
              <button
                onClick={handleRenameProject}
                className="text-xs px-3.5 py-1.5 rounded-lg bg-[#16865A] text-white font-bold"
              >
                Save Name
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Project Modal */}
      {deleteConfirmProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-xl">
            <h3 className="text-sm font-bold text-rose-600">Delete Project?</h3>
            <p className="text-xs text-slate-500">
              Are you sure you want to permanently delete <strong>{deleteConfirmProject.title}</strong> and its files?
            </p>
            <div className="flex justify-end gap-2">
              <button onClick={() => setDeleteConfirmProject(null)} className="text-xs px-3 py-1.5">
                Cancel
              </button>
              <button
                onClick={() => handleDeleteSavedProject(deleteConfirmProject)}
                className="text-xs px-3.5 py-1.5 rounded-lg bg-rose-600 text-white font-bold"
              >
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Snapshot Rollback Modal */}
      {showSnapshotModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-5 space-y-3 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">Project Snapshots ({snapshots.length})</h3>
              <button onClick={() => setShowSnapshotModal(false)} className="text-xs">✕</button>
            </div>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {snapshots.map((snap) => (
                <div key={snap.id} className="p-2.5 rounded-xl border border-slate-200 dark:border-white/10 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-bold">{snap.name}</p>
                    <p className="text-[10px] text-slate-500">{snap.timestamp}</p>
                  </div>
                  <button
                    onClick={() => handleRollback(snap)}
                    className="px-2.5 py-1 rounded bg-[#16865A] text-white font-bold"
                  >
                    Rollback
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
