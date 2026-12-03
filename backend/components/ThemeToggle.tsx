"use client";

import { useEffect, useState } from "react";

export interface ThemeToggleProps {
  collapsed?: boolean;
  className?: string;
}

export default function ThemeToggle({ collapsed = false, className = "" }: ThemeToggleProps) {
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("campusgrow_theme");
      const prefersDark =
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-color-scheme: dark)").matches;
      const initial: "light" | "dark" =
        saved === "dark" || saved === "light" ? saved : prefersDark ? "dark" : "light";
      setTheme(initial);
      applyTheme(initial);
    } catch {
      // ignore
    }
  }, []);

  const applyTheme = (next: "light" | "dark") => {
    const root = document.documentElement;
    if (next === "dark") {
      root.classList.add("dark");
      root.classList.remove("light");
      root.style.colorScheme = "dark";
    } else {
      root.classList.remove("dark");
      root.classList.add("light");
      root.style.colorScheme = "light";
    }
  };

  const toggle = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    try {
      localStorage.setItem("campusgrow_theme", next);
    } catch {
      // ignore
    }
    applyTheme(next);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
      title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#B9E4C9]/70 dark:border-white/15 bg-white/80 dark:bg-slate-900/80 hover:bg-[#E8F5E9] dark:hover:bg-slate-800 text-[#102B24] dark:text-slate-100 px-2.5 py-2 text-xs font-bold transition cursor-pointer ${className}`}
    >
      <span>{theme === "dark" ? "☀️" : "🌙"}</span>
      {!collapsed && <span className="hidden sm:inline">{theme === "dark" ? "Light" : "Dark"}</span>}
    </button>
  );
}
