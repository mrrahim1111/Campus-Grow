"use client";

import { useEffect, useState, useRef, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import ReactMarkdown from "react-markdown";
import AmbientBackground from "@/components/AmbientBackground";
import CGPointsIcon from "@/components/CGPointsIcon";
import StudentAvatar from "@/components/StudentAvatar";
import { useSupabaseUser } from "@/hooks/useSupabaseUser";
import { MentorMode } from "@/lib/mentorKnowledgeEngine";

type MentorPersona = "eli5" | "architect" | "faang" | "doctor";

interface ChatMessage {
  id: string;
  sender: "mentor" | "student";
  text: string;
  timestamp: string;
  model?: string;
  provider?: string;
  quiz?: {
    question: string;
    options: string[];
    correct: string;
    explanation: string;
  };
  selectedQuizAnswer?: string;
  followUps?: string[];
  error?: string;
}

interface ConversationSummary {
  id: string;
  title: string;
  persona: string;
  context_lesson?: string | null;
  updated_at: string;
}

interface ModelOption {
  id: string;
  provider: string;
  label: string;
  creditMultiplier: number;
}

const PERSONA_CONFIGS: Record<
  MentorPersona,
  { name: string; icon: string; desc: string }
> = {
  eli5: {
    name: "Intuitive Tutor",
    icon: "💡",
    desc: "Clear mental models, analogies & step-by-step code walkthroughs",
  },
  architect: {
    name: "Principal Architect",
    icon: "🏛️",
    desc: "Distributed systems, trade-offs, clean design & production architecture",
  },
  faang: {
    name: "Interview Coach",
    icon: "💼",
    desc: "Big-O optimization, edge cases, OA patterns & complexity trade-offs",
  },
  doctor: {
    name: "Bug Doctor",
    icon: "🩺",
    desc: "Compiler errors, segfaults, memory leaks & line-by-line debugging",
  },
};

const SUGGESTED_PROMPTS = [
  {
    title: "Pointers & Stack vs Heap",
    category: "Systems & C",
    prompt:
      "Explain how pointers, stack frames, and heap memory work in C with a step-by-step memory diagram and common segfault pitfalls.",
  },
  {
    title: "Dynamic Programming Patterns",
    category: "Algorithms",
    prompt:
      "Teach me how to recognize when a problem needs Dynamic Programming and walk through a dry run of 0/1 Knapsack.",
  },
  {
    title: "Database Indexing & B+ Trees",
    category: "DBMS & SQL",
    prompt:
      "How do B+ Tree indexes speed up SQL queries internally, and when does adding an index hurt write performance?",
  },
  {
    title: "Distributed Rate Limiter",
    category: "System Design",
    prompt:
      "Walk through designing a distributed rate limiter handling 100k RPS using Redis and Token Bucket vs Sliding Window.",
  },
  {
    title: "Debug Async / Race Condition",
    category: "Debugging",
    prompt:
      "What causes race conditions in concurrent APIs or threads, and how do mutexes and atomic database transactions prevent them?",
  },
  {
    title: "Plan Full-Stack Project",
    category: "Project Guidance",
    prompt:
      "How should I structure a full-stack expense tracker with auth, PostgreSQL schema, REST APIs, and unit tests?",
  },
];

function CodeBlockWithCopy({
  language,
  code,
}: {
  language: string;
  code: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="my-3 rounded-2xl overflow-hidden border border-slate-800 bg-[#0B1120] text-slate-100 shadow-sm">
      <div className="flex items-center justify-between px-4 py-2 bg-slate-900/90 border-b border-slate-800 text-[11px]">
        <span className="font-mono font-bold uppercase text-emerald-400">
          {language || "code"}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="px-2.5 py-0.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 font-semibold transition cursor-pointer"
        >
          {copied ? "✓ Copied" : "Copy"}
        </button>
      </div>
      <pre className="p-4 overflow-x-auto text-xs leading-relaxed font-mono text-sky-100">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function MentorWorkspaceInner() {
  const searchParams = useSearchParams();
  const lessonParam = searchParams.get("lesson") || "";
  const topicParam = searchParams.get("topic") || "";
  const langParam = searchParams.get("lang") || "";

  const { user, profile } = useSupabaseUser();
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [persona, setPersona] = useState<MentorPersona>("eli5");
  const [mode, setMode] = useState<MentorMode>("EXPLAIN");
  const [models, setModels] = useState<ModelOption[]>([]);
  const [selectedModelId, setSelectedModelId] = useState<string>("");

  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [showHistorySidebar, setShowHistorySidebar] = useState(true);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);

  const [creditBalance, setCreditBalance] = useState<number | null>(null);
  const [creditAllowance, setCreditAllowance] = useState<number>(60);
  const [planName, setPlanName] = useState<"free" | "pro">("free");

  // Load configured AI capabilities & wallet credits
  useEffect(() => {
    fetch("/api/ai/capabilities")
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.models) && d.models.length > 0) {
          setModels(d.models);
          setSelectedModelId(d.models[0].id);
        }
      })
      .catch(() => {});

    fetch("/api/credits")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.wallet) {
          setCreditBalance(d.wallet.balance);
          setCreditAllowance(d.wallet.monthlyAllowance);
          setPlanName(d.wallet.plan);
        }
      })
      .catch(() => {});

    loadConversations();
  }, [user]);

  useEffect(() => {
    if (topicParam && messages.length === 0) {
      setInput(`Explain "${topicParam}" clearly with internal mechanics, a code example, and common mistakes.`);
    }
  }, [topicParam]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isStreaming]);

  const loadConversations = async () => {
    try {
      const res = await fetch("/api/mentor/conversations");
      if (res.ok) {
        const data = await res.json();
        setConversations(data.conversations || []);
      }
    } catch {
      // ignore
    }
  };

  const openConversation = async (id: string) => {
    setErrorBanner(null);
    try {
      const res = await fetch(`/api/mentor/conversations?conversationId=${id}`);
      if (!res.ok) return;
      const data = await res.json();
      setActiveConversationId(id);
      if (data.conversation?.persona && PERSONA_CONFIGS[data.conversation.persona as MentorPersona]) {
        setPersona(data.conversation.persona as MentorPersona);
      }
      const loaded: ChatMessage[] = (data.messages || []).map((m: Record<string, unknown>) => {
        const payload = (m.payload as Record<string, unknown>) || {};
        return {
          id: String(m.id),
          sender: m.role === "assistant" ? "mentor" : "student",
          text: String(m.content || ""),
          timestamp: new Date(String(m.created_at || Date.now())).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
          model: m.model_used ? String(m.model_used) : undefined,
          quiz: payload.quiz as ChatMessage["quiz"],
          followUps: payload.followUps as string[] | undefined,
        };
      });
      setMessages(loaded);
    } catch {
      // ignore
    }
  };

  const deleteConversation = async (id: string) => {
    try {
      await fetch(`/api/mentor/conversations?conversationId=${id}`, { method: "DELETE" });
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeConversationId === id) {
        startNewConversation();
      }
    } catch {
      // ignore
    }
  };

  const startNewConversation = () => {
    setActiveConversationId(null);
    setMessages([]);
    setErrorBanner(null);
    textareaRef.current?.focus();
  };

  const sendPrompt = async (promptText: string, replaceLastAssistant = false) => {
    const trimmed = promptText.trim();
    if (!trimmed || isStreaming) return;

    setErrorBanner(null);
    setInput("");
    if (textareaRef.current) textareaRef.current.style.height = "auto";

    const nowTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const assistantMsgId = `mentor-${Date.now()}`;

    let historyPayload = messages.map((m) => ({ sender: m.sender, text: m.text }));
    if (replaceLastAssistant) {
      setMessages((prev) => {
        const trimmedList =
          prev.length > 0 && prev[prev.length - 1].sender === "mentor"
            ? prev.slice(0, -1)
            : prev;
        historyPayload = trimmedList.map((m) => ({ sender: m.sender, text: m.text }));
        return [
          ...trimmedList,
          { id: assistantMsgId, sender: "mentor", text: "", timestamp: nowTime },
        ];
      });
    } else {
      const studentMsg: ChatMessage = {
        id: `student-${Date.now()}`,
        sender: "student",
        text: trimmed,
        timestamp: nowTime,
      };
      const placeholderAssistant: ChatMessage = {
        id: assistantMsgId,
        sender: "mentor",
        text: "",
        timestamp: nowTime,
      };
      setMessages((prev) => [...prev, studentMsg, placeholderAssistant]);
    }

    setIsStreaming(true);

    try {
      const operationId = `mentor:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`;
      const res = await fetch("/api/mentor/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          mode,
          persona,
          preferredModelId: selectedModelId || undefined,
          conversationId: activeConversationId || undefined,
          operationId,
          stream: true,
          lessonContext: lessonParam || topicParam
            ? {
                lessonId: lessonParam || undefined,
                lessonTitle: topicParam || lessonParam || undefined,
                language: langParam || undefined,
              }
            : undefined,
          profile: {
            name: profile?.name || "Student",
            branch: profile?.branch || "Computer Science",
            year: profile?.year || "Engineering",
          },
          history: historyPayload,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        const errMsg =
          errData.code === "INSUFFICIENT_CREDITS"
            ? `You have ${errData.balance ?? 0} CG Points available (${errData.required ?? 1} required). Visit Subscription & CG Points to top up.`
            : errData.error || "Unable to complete request.";
        setErrorBanner(errMsg);
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantMsgId ? { ...m, error: errMsg, text: errMsg } : m))
        );
        return;
      }

      const reader = res.body?.getReader();
      if (!reader) throw new Error("No response stream received.");

      const decoder = new TextDecoder();
      let buffer = "";
      let currentEvent = "message";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (line.startsWith("event: ")) {
            currentEvent = line.slice(7).trim();
          } else if (line.startsWith("data: ")) {
            const raw = line.slice(6).trim();
            if (!raw) continue;
            try {
              const payload = JSON.parse(raw);

              if (currentEvent === "meta") {
                if (payload.conversationId) setActiveConversationId(payload.conversationId);
                if (typeof payload.remainingCredits === "number") {
                  setCreditBalance(payload.remainingCredits);
                }
              } else if (currentEvent === "delta") {
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantMsgId ? { ...m, text: m.text + (payload.text || "") } : m
                  )
                );
              } else if (currentEvent === "done") {
                if (payload.conversationId) setActiveConversationId(payload.conversationId);
                if (typeof payload.remainingCredits === "number") {
                  setCreditBalance(payload.remainingCredits);
                }
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantMsgId
                      ? {
                          ...m,
                          text: payload.text || m.text,
                          model: payload.model,
                          provider: payload.provider,
                          quiz: payload.quiz,
                          followUps: payload.followUps,
                        }
                      : m
                  )
                );
                loadConversations();
              } else if (currentEvent === "error") {
                setErrorBanner(payload.error || "AI Mentor error (CG Points refunded if charged).");
                if (typeof payload.remainingCredits === "number") {
                  setCreditBalance(payload.remainingCredits);
                }
              }
            } catch {
              // ignore malformed SSE chunk
            }
          }
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Connection interrupted. Please retry.";
      setErrorBanner(msg);
      setMessages((prev) =>
        prev.map((m) => (m.id === assistantMsgId ? { ...m, error: msg, text: m.text || msg } : m))
      );
    } finally {
      setIsStreaming(false);
    }
  };

  const handleRetryMessage = (idx: number) => {
    // Find nearest preceding student prompt
    for (let i = idx - 1; i >= 0; i--) {
      if (messages[i].sender === "student") {
        sendPrompt(messages[i].text, true);
        return;
      }
    }
  };

  return (
    <AmbientBackground intensity="dashboard">
      <div className="flex-1 flex h-[calc(100vh-4.25rem)] overflow-hidden">
        {/* ── Left Conversation History Sidebar ── */}
        {showHistorySidebar && (
          <aside className="hidden md:flex w-72 shrink-0 flex-col border-r border-[#B9E4C9]/60 dark:border-white/10 bg-white/75 dark:bg-slate-950/75 backdrop-blur-xl">
            <div className="p-4 border-b border-[#B9E4C9]/40 dark:border-white/10 space-y-3">
              <button
                type="button"
                onClick={startNewConversation}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#16865A] hover:bg-[#0B7650] text-white text-xs font-extrabold shadow-xs transition cursor-pointer"
              >
                <span>＋</span>
                <span>New Conversation</span>
              </button>

              {creditBalance !== null && (
                <Link
                  href="/subscription"
                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-[#B9E4C9] dark:border-emerald-800/50 text-[11px] font-bold text-[#102B24] dark:text-emerald-200 hover:brightness-95 transition"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <CGPointsIcon className="w-3.5 h-3.5" />
                    <span>{planName === "pro" ? "Pro CG Points" : "Free CG Points"}</span>
                  </span>
                  <span className="font-mono text-[#16865A] dark:text-emerald-300">
                    {creditBalance}/{creditAllowance}
                  </span>
                </Link>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
              <p className="px-2 py-1 text-[10px] font-black uppercase tracking-wider text-[#557267] dark:text-slate-400">
                Recent Conversations
              </p>
              {conversations.length === 0 ? (
                <p className="px-2 py-4 text-xs text-[#557267] dark:text-slate-500">
                  Your saved engineering conversations appear here.
                </p>
              ) : (
                conversations.map((c) => {
                  const isActive = c.id === activeConversationId;
                  return (
                    <div
                      key={c.id}
                      className={`group flex items-center justify-between rounded-xl px-3 py-2 text-xs transition cursor-pointer ${
                        isActive
                          ? "bg-emerald-500/15 text-[#0B7650] dark:text-emerald-300 font-bold border border-emerald-500/30"
                          : "hover:bg-slate-100/80 dark:hover:bg-white/5 text-[#102B24] dark:text-slate-300"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => openConversation(c.id)}
                        className="flex-1 text-left truncate cursor-pointer"
                      >
                        {c.title}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteConversation(c.id)}
                        className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-rose-500 ml-2 cursor-pointer"
                        title="Delete conversation"
                      >
                        ✕
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </aside>
        )}

        {/* ── Main Conversational Workspace ── */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Mentor Bar */}
          <div className="px-4 sm:px-6 py-3 border-b border-[#B9E4C9]/50 dark:border-white/10 bg-white/75 dark:bg-slate-950/75 backdrop-blur-xl flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setShowHistorySidebar(!showHistorySidebar)}
                className="hidden md:inline-flex p-2 rounded-xl border border-[#B9E4C9]/70 dark:border-white/15 bg-white dark:bg-slate-900 text-xs font-bold cursor-pointer"
                title="Toggle conversation history"
              >
                ☰
              </button>
                <div className="flex items-center gap-2.5">
                  <StudentAvatar
                    name={profile?.name || "Student"}
                    avatarUrl={profile?.avatar_url}
                    avatarType={profile?.avatar_type}
                    sizeClass="h-8 w-8"
                    textClass="text-xs"
                  />
                  <div>
                    <div className="flex items-center gap-2">
                      <h1 className="text-sm sm:text-base font-black text-[#102B24] dark:text-white">
                        CampusGrow AI Mentor
                      </h1>
                      {(lessonParam || topicParam) && (
                        <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-[#0B7650] dark:text-emerald-300 border border-[#B9E4C9] dark:border-emerald-700/40">
                          📖 Context: {topicParam || lessonParam}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#557267] dark:text-slate-400">
                      {PERSONA_CONFIGS[persona].name} • {profile?.year || "Engineering"} ({profile?.branch || "CSE"})
                    </p>
                  </div>
                </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <select
                value={persona}
                onChange={(e) => setPersona(e.target.value as MentorPersona)}
                className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-white dark:bg-slate-900 border border-[#B9E4C9] dark:border-white/15 text-[#102B24] dark:text-slate-100"
              >
                {Object.entries(PERSONA_CONFIGS).map(([k, cfg]) => (
                  <option key={k} value={k}>
                    {cfg.icon} {cfg.name}
                  </option>
                ))}
              </select>

              {models.length > 0 && (
                <select
                  value={selectedModelId}
                  onChange={(e) => setSelectedModelId(e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-white dark:bg-slate-900 border border-[#B9E4C9] dark:border-white/15 text-[#102B24] dark:text-slate-100"
                >
                  {models.map((m) => (
                    <option key={m.id} value={m.id}>
                  <option key={m.id} value={m.id}>
                    {m.label} ({m.creditMultiplier} CG Pts)
                  </option>
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                onClick={startNewConversation}
                className="md:hidden px-3 py-1.5 rounded-xl text-xs font-bold bg-[#16865A] text-white"
              >
                + New
              </button>
            </div>
          </div>

          {/* Scrollable Messages / Welcome Screen */}
          <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-10 py-6">
            <div className="max-w-3xl mx-auto space-y-6">
              {errorBanner && (
                <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-700 text-rose-800 dark:text-rose-200 text-xs font-semibold flex items-center justify-between gap-4">
                  <span>⚠️ {errorBanner}</span>
                  <Link href="/subscription" className="underline font-bold shrink-0">
                    Manage CG Points →
                  </Link>
                </div>
              )}

              {messages.length === 0 ? (
                <div className="py-6 sm:py-10 space-y-8">
                  <div className="text-center space-y-3">
                    <div className="mx-auto h-14 w-14 rounded-2xl bg-gradient-to-br from-[#16865A] to-[#55C8FF] flex items-center justify-center text-3xl shadow-lg text-white">
                      🧠
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-black text-[#102B24] dark:text-white tracking-tight">
                      What are we mastering today{profile?.name ? `, ${profile.name.split(" ")[0]}` : ""}?
                    </h2>
                    <p className="text-xs sm:text-sm text-[#557267] dark:text-slate-400 max-w-xl mx-auto">
                      Ask about algorithms, pointers, SQL indexing, OS deadlocks, ML models, system design, or paste broken code for step-by-step debugging.
                    </p>
                  </div>

                  {/* Persona Quick Selector */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {(Object.entries(PERSONA_CONFIGS) as Array<[MentorPersona, (typeof PERSONA_CONFIGS)[MentorPersona]]>).map(
                      ([key, cfg]) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setPersona(key)}
                          className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                            persona === key
                              ? "border-[#16865A] bg-emerald-50/80 dark:bg-emerald-950/40 shadow-xs"
                              : "border-[#B9E4C9]/60 dark:border-white/10 bg-white/80 dark:bg-slate-900/60 hover:border-[#16865A]"
                          }`}
                        >
                          <span className="text-lg block">{cfg.icon}</span>
                          <p className="text-xs font-extrabold text-[#102B24] dark:text-white mt-1">
                            {cfg.name}
                          </p>
                          <p className="text-[10px] text-[#557267] dark:text-slate-400 mt-0.5 line-clamp-2">
                            {cfg.desc}
                          </p>
                        </button>
                      )
                    )}
                  </div>

                  {/* Suggested Engineering Prompts */}
                  <div className="space-y-2.5">
                    <p className="text-[11px] font-black uppercase tracking-wider text-[#557267] dark:text-slate-400">
                      Suggested Starting Prompts
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {SUGGESTED_PROMPTS.map((item) => (
                        <button
                          key={item.title}
                          type="button"
                          onClick={() => sendPrompt(item.prompt)}
                          className="p-4 rounded-2xl bg-white/85 dark:bg-slate-900/75 border border-[#B9E4C9]/70 dark:border-white/10 hover:border-[#16865A] text-left transition shadow-2xs hover:shadow-sm cursor-pointer group"
                        >
                          <span className="text-[10px] font-black uppercase text-[#16865A] dark:text-emerald-400">
                            {item.category}
                          </span>
                          <p className="text-xs font-extrabold text-[#102B24] dark:text-white mt-1 group-hover:text-[#16865A] transition">
                            {item.title} →
                          </p>
                          <p className="text-[11px] text-[#557267] dark:text-slate-400 mt-1 line-clamp-2">
                            {item.prompt}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                messages.map((msg, idx) => {
                  const isStudent = msg.sender === "student";
                  return (
                    <div
                      key={msg.id}
                      className={`flex ${isStudent ? "justify-end" : "justify-start"}`}
                    >
                      <div
                        className={`max-w-[92%] sm:max-w-[85%] rounded-3xl p-4 sm:p-5 ${
                          isStudent
                            ? "bg-[#16865A] text-white shadow-sm rounded-br-md"
                            : "bg-white/95 dark:bg-slate-900/90 border border-[#B9E4C9]/70 dark:border-white/10 text-[#102B24] dark:text-slate-100 shadow-xs rounded-bl-md w-full"
                        }`}
                      >
                        {isStudent ? (
                          <p className="text-xs sm:text-sm whitespace-pre-wrap leading-relaxed">
                            {msg.text}
                          </p>
                        ) : (
                          <div className="space-y-3">
                            <div className="flex items-center justify-between text-[10px] text-[#557267] dark:text-slate-400 border-b border-slate-100 dark:border-white/10 pb-2">
                              <span className="font-bold uppercase tracking-wider">
                                {PERSONA_CONFIGS[persona].icon} {msg.model || "CampusGrow Mentor"}
                              </span>
                              <span>{msg.timestamp}</span>
                            </div>

                            {msg.text ? (
                              <div className="prose prose-sm dark:prose-invert max-w-none text-xs sm:text-sm leading-relaxed">
                                <ReactMarkdown
                                  components={{
                                    code(props) {
                                      const { className, children } = props;
                                      const match = /language-(\w+)/.exec(className || "");
                                      const raw = String(children).replace(/\n$/, "");
                                      if (match || raw.includes("\n")) {
                                        return (
                                          <CodeBlockWithCopy
                                            language={match?.[1] || "code"}
                                            code={raw}
                                          />
                                        );
                                      }
                                      return (
                                        <code className="px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-slate-800 text-[#0B7650] dark:text-emerald-300 font-mono text-xs">
                                          {children}
                                        </code>
                                      );
                                    },
                                  }}
                                >
                                  {msg.text}
                                </ReactMarkdown>
                              </div>
                            ) : (
                              <div className="flex items-center gap-2 text-xs text-[#557267] dark:text-slate-400 py-2">
                                <span className="h-2.5 w-2.5 rounded-full bg-[#16865A] animate-pulse" />
                                <span>Thinking and structuring explanation...</span>
                              </div>
                            )}

                            {/* Interactive Check Quiz if provided */}
                            {msg.quiz && (
                              <div className="mt-3 p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-[#B9E4C9] dark:border-emerald-800/50 space-y-2">
                                <p className="text-xs font-extrabold text-[#0B7650] dark:text-emerald-300">
                                  ⚡ Quick Concept Check: {msg.quiz.question}
                                </p>
                                <div className="grid grid-cols-1 gap-1.5">
                                  {msg.quiz.options.map((opt) => {
                                    const picked = msg.selectedQuizAnswer === opt;
                                    const isCorrect = opt === msg.quiz?.correct;
                                    return (
                                      <button
                                        key={opt}
                                        type="button"
                                        onClick={() =>
                                          setMessages((prev) =>
                                            prev.map((m) =>
                                              m.id === msg.id ? { ...m, selectedQuizAnswer: opt } : m
                                            )
                                          )
                                        }
                                        className={`px-3 py-2 rounded-xl text-left text-xs border transition cursor-pointer ${
                                          msg.selectedQuizAnswer
                                            ? isCorrect
                                              ? "bg-emerald-100 dark:bg-emerald-900/60 border-emerald-500 font-bold"
                                              : picked
                                              ? "bg-rose-100 dark:bg-rose-900/60 border-rose-500"
                                              : "bg-white/60 dark:bg-slate-800/40 border-slate-200 dark:border-white/10"
                                            : "bg-white dark:bg-slate-800 border-slate-200 dark:border-white/10 hover:border-[#16865A]"
                                        }`}
                                      >
                                        {opt}
                                      </button>
                                    );
                                  })}
                                </div>
                                {msg.selectedQuizAnswer && (
                                  <p className="text-[11px] text-[#102B24] dark:text-slate-200 pt-1">
                                    💡 {msg.quiz.explanation}
                                  </p>
                                )}
                              </div>
                            )}

                            {/* Follow-up suggestions */}
                            {msg.followUps && msg.followUps.length > 0 && !isStreaming && (
                              <div className="flex flex-wrap gap-1.5 pt-1">
                                {msg.followUps.map((fq) => (
                                  <button
                                    key={fq}
                                    type="button"
                                    onClick={() => sendPrompt(fq)}
                                    className="text-[11px] font-semibold px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-[#E8F5E9] dark:hover:bg-emerald-950/60 text-[#102B24] dark:text-slate-200 border border-slate-200 dark:border-white/10 transition cursor-pointer"
                                  >
                                    {fq}
                                  </button>
                                ))}
                              </div>
                            )}

                            {/* Action Row: Copy & Retry */}
                            {msg.text && !isStreaming && (
                              <div className="flex items-center gap-3 pt-2 border-t border-slate-100 dark:border-white/10 text-[11px] text-[#557267] dark:text-slate-400">
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard.writeText(msg.text);
                                    setCopiedMsgId(msg.id);
                                    setTimeout(() => setCopiedMsgId(null), 1500);
                                  }}
                                  className="hover:text-[#16865A] font-semibold cursor-pointer"
                                >
                                  {copiedMsgId === msg.id ? "✓ Copied response" : "📋 Copy"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRetryMessage(idx)}
                                  className="hover:text-[#16865A] font-semibold cursor-pointer"
                                >
                                  ↻ Regenerate
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>
          </div>

          {/* ── Bottom Prompt Composer ── */}
          <div className="p-3 sm:p-5 border-t border-[#B9E4C9]/50 dark:border-white/10 bg-white/80 dark:bg-slate-950/80 backdrop-blur-xl">
            <div className="max-w-3xl mx-auto space-y-2">
              <div className="flex items-center justify-between px-1 text-[11px]">
                <div className="flex items-center gap-1.5">
                  {(["EXPLAIN", "DEBUG", "QUIZ", "CODE_REVIEW"] as MentorMode[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMode(m)}
                      className={`px-2.5 py-0.5 rounded-full font-bold transition cursor-pointer ${
                        mode === m
                          ? "bg-[#16865A] text-white"
                          : "bg-slate-100 dark:bg-slate-800 text-[#557267] dark:text-slate-400 hover:text-[#102B24]"
                      }`}
                    >
                      {m.replace("_", " ")}
                    </button>
                  ))}
                </div>
                {creditBalance !== null && (
                  <Link
                    href="/subscription"
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#557267] dark:text-slate-400 hover:text-[#16865A]"
                  >
                    <CGPointsIcon className="w-3 h-3" />
                    <span>{creditBalance} CG Points left</span>
                  </Link>
                )}
              </div>

              <div className="flex items-end gap-2 rounded-2xl border-2 border-[#B9E4C9] dark:border-white/15 bg-white dark:bg-slate-900 p-2.5 shadow-sm focus-within:border-[#16865A] transition">
                <textarea
                  ref={textareaRef}
                  rows={2}
                  value={input}
                  onChange={(e) => {
                    setInput(e.target.value);
                    e.target.style.height = "auto";
                    e.target.style.height = `${Math.min(e.target.scrollHeight, 180)}px`;
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      sendPrompt(input);
                    }
                  }}
                  placeholder="Ask anything in CS, paste buggy code, or ask about your current lesson (Enter to send)..."
                  className="flex-1 resize-none bg-transparent px-2 py-1 text-xs sm:text-sm text-[#102B24] dark:text-white placeholder-slate-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => sendPrompt(input)}
                  disabled={isStreaming || !input.trim()}
                  className="px-4 py-2.5 rounded-xl bg-[#16865A] hover:bg-[#0B7650] disabled:opacity-40 text-white text-xs font-extrabold transition cursor-pointer shrink-0"
                >
                  {isStreaming ? "Streaming..." : "Send ↑"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AmbientBackground>
  );
}

export default function MentorPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-500 border-t-transparent" />
        </div>
      }
    >
      <MentorWorkspaceInner />
    </Suspense>
  );
}
