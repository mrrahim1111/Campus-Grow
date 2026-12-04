"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useSupabaseUser } from "@/hooks/useSupabaseUser";
import ThemeToggle from "@/components/ThemeToggle";
import StudentAvatar from "@/components/StudentAvatar";
import CGPointsIcon from "@/components/CGPointsIcon";
import { getDailyProgressLogs } from "@/lib/progress";
import { showStudyBrowserNotification } from "@/lib/reminders";

interface TopNavigationProps {
  onOpenMobileMenu?: () => void;
}

function getPageContextLabel(pathname: string): string {
  if (pathname === "/dashboard") return "Overview";
  if (pathname.startsWith("/learning-hub") || pathname.startsWith("/courses") || pathname.startsWith("/explore") || pathname.startsWith("/lessons") || pathname.startsWith("/quiz") || pathname.startsWith("/year")) {
    return "Learning Hub";
  }
  if (pathname.startsWith("/mentor")) return "AI Mentor";
  if (pathname.startsWith("/studio")) return "Studio";
  if (pathname.startsWith("/project-hub") || pathname.startsWith("/agentkit")) return "Studio / Project Hub";
  if (pathname.startsWith("/workspace")) return "Studio / Workspace";
  if (pathname.startsWith("/quiz")) return "Studio / Quiz Center";
  if (pathname.startsWith("/community")) return "Studio / Community";
  if (pathname.startsWith("/discover-role") || pathname.startsWith("/career")) return "Role Explorer";
  if (pathname.startsWith("/cohorts")) return "Live Cohorts";
  if (pathname.startsWith("/subscription")) return "Subscription & Credits";
  if (pathname.startsWith("/settings")) return "Settings";
  if (pathname.startsWith("/profile")) return "Student Profile";
  if (pathname.startsWith("/progress")) return "Learning Progress";
  if (pathname.startsWith("/admin")) return "Curriculum Admin";
  return "Workspace";
}

interface RealNotificationItem {
  id: string;
  title: string;
  desc: string;
  href: string;
}

export default function TopNavigation({ onOpenMobileMenu }: TopNavigationProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, profile, isPro, signOut } = useSupabaseUser();

  const [searchQuery, setSearchQuery] = useState("");
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [studentName, setStudentName] = useState("Student");
  const [studentBranch, setStudentBranch] = useState("CSE");
  const [creditBalance, setCreditBalance] = useState<number | null>(null);
  const [notifications, setNotifications] = useState<RealNotificationItem[]>([]);

  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("studentData");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.name) setStudentName(parsed.name);
        if (parsed.branch) setStudentBranch(parsed.branch);
      }

      // Compute authentic notifications from real state
      const alerts: RealNotificationItem[] = [];
      const logs = getDailyProgressLogs(1);
      const checkedToday = logs[0] && (logs[0].goalMet || logs[0].lessonsCompleted.length > 0);
      if (!checkedToday) {
        alerts.push({
          id: "checkin",
          title: "Daily check-in pending",
          desc: "Log today's study check-in or complete a lesson to keep your streak active.",
          href: "/dashboard",
        });
      }
      if (!localStorage.getItem("diagnosticAssessment")) {
        alerts.push({
          id: "diagnostic",
          title: "Diagnostic assessment available",
          desc: "Take a quick skill check to calibrate your dashboard recommendations.",
          href: "/assessment",
        });
      }
      setNotifications(alerts);
      // Sync due reminders + fetch real in-app notifications
      Promise.all([
        fetch("/api/reminders", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
        fetch("/api/notifications", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      ])
        .then(([remData, notifData]) => {
          if (remData?.dueReminders?.length > 0 && notifData?.preferences?.browser_push_enabled) {
            for (const due of remData.dueReminders) {
              showStudyBrowserNotification(
                due.title,
                due.subject ? `Scheduled focus: ${due.subject}` : "Your CampusGrow study reminder is due.",
                "/learning-hub"
              );
            }
          }
          if (Array.isArray(notifData?.notifications) && notifData.notifications.length > 0) {
            const dbAlerts: RealNotificationItem[] = notifData.notifications
              .filter((n: { read_at?: string | null }) => !n.read_at)
              .slice(0, 5)
              .map((n: { id: string; title: string; body: string; action_url?: string | null }) => ({
                id: n.id,
                title: n.title,
                desc: n.body,
                href: n.action_url || "/reminders",
              }));
            if (dbAlerts.length > 0) {
              setNotifications((prev) => [...dbAlerts, ...prev.filter((p) => p.id === "low-credits")]);
            }
          }
        })
        .catch(() => {});

      // Fetch CG Points balance
    } catch {
      // Ignore storage error
    }

    fetch("/api/credits", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.wallet && typeof data.wallet.balance === "number") {
          setCreditBalance(data.wallet.balance);
          if (data.wallet.balance <= 15) {
            setNotifications((prev) => [
              ...prev.filter((p) => p.id !== "low-credits"),
              {
                id: "low-credits",
                title: `Low CG Points (${data.wallet.balance} left)`,
                desc: "View usage breakdown or upgrade allocation for Project Hub builds.",
                href: "/subscription",
              },
            ]);
          }
        }
      })
      .catch(() => {
        // ignore network error
      });
  }, [pathname]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setIsNotificationsOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setIsProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    router.push(`/explore?q=${encodeURIComponent(searchQuery.trim())}`);
  };

  const displayName =
    profile?.name || (user?.user_metadata?.name as string | undefined) || studentName || "Student";
  const userInitial = displayName.charAt(0).toUpperCase();
  const pageContext = getPageContextLabel(pathname);

  return (
    <header className="sticky top-0 z-20 h-16 w-full border-b border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-[#0B1524]/85 backdrop-blur-xl transition-colors duration-200">
      <div className="h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
        {/* Left: Mobile drawer button + Page Context Breadcrumb */}
        <div className="flex items-center gap-3 min-w-0">
          {onOpenMobileMenu && (
            <button
              onClick={onOpenMobileMenu}
              type="button"
              className="lg:hidden p-2 rounded-xl text-[#0F1E28] dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition cursor-pointer"
              aria-label="Open mobile navigation"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
          )}

          <div className="flex items-center gap-1.5 sm:gap-2 text-xs font-medium text-slate-500 dark:text-slate-400 min-w-0">
            <Link
              href="/dashboard"
              className="shrink-0 font-semibold text-[#0F1E28] dark:text-white hover:text-[#16865A] dark:hover:text-[#13C995] transition"
            >
              CampusGrow
            </Link>
            <span className="hidden sm:inline">/</span>
            <span className="hidden sm:inline text-[#0F1E28] dark:text-slate-200 font-semibold truncate">
              {pageContext}
            </span>
            <span className="hidden md:inline text-slate-300 dark:text-slate-600">·</span>
            <span className="hidden md:inline text-slate-500 dark:text-slate-400">
              {profile?.branch?.toUpperCase() || studentBranch}
            </span>
          </div>
        </div>

        {/* Center: Functional Curriculum Search */}
        <div className="flex-1 max-w-md hidden sm:block">
          <form onSubmit={handleSearchSubmit} className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z" />
              </svg>
            </span>
            <input
              ref={searchInputRef}
              type="search"
              name="globalSearch"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search lessons, domains, languages..."
              className="w-full pl-9 pr-12 py-1.5 rounded-xl text-xs bg-slate-100/70 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 text-[#0F1E28] dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-[#16865A]/30 dark:focus:ring-[#13C995]/30 transition"
            />
            <kbd className="absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-white/10">
              ⌘K
            </kbd>
          </form>
        </div>

        {/* Right: CG Points Balance Shortcut, Theme Switcher, Notifications, Profile Menu */}
        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/subscription"
            title="Subscription & CG Points Ledger"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-white/5 hover:border-[#16865A]/40 dark:hover:border-[#13C995]/40 text-xs font-semibold text-[#0F1E28] dark:text-slate-100 transition"
          >
            <CGPointsIcon className="w-3.5 h-3.5" />
            <span>{creditBalance !== null ? `${creditBalance} CG Pts` : "CG Points"}</span>
          </Link>

          <ThemeToggle collapsed />

          {/* Functional Notifications Dropdown */}
          <div ref={notifRef} className="relative">
            <button
              onClick={() => setIsNotificationsOpen(!isNotificationsOpen)}
              type="button"
              className="relative p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition cursor-pointer"
              aria-label="Notifications"
            >
              <svg className="w-[18px] h-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
              </svg>
              {notifications.length > 0 && (
                <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#16865A] dark:bg-[#13C995]" />
              )}
            </button>

            {isNotificationsOpen && (
              <div className="absolute right-0 mt-2 w-80 rounded-2xl bg-white dark:bg-[#0F1B2E] border border-slate-200 dark:border-white/10 shadow-xl p-3 z-50">
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100 dark:border-white/10">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#0F1E28] dark:text-white">
                    Updates
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    {notifications.length} active
                  </span>
                </div>
                {notifications.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
                    You&apos;re all caught up for today.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {notifications.map((n) => (
                      <Link
                        key={n.id}
                        href={n.href}
                        onClick={() => setIsNotificationsOpen(false)}
                        className="block p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-white/5 transition"
                      >
                        <p className="text-xs font-semibold text-[#0F1E28] dark:text-white">
                          {n.title}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                          {n.desc}
                        </p>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Minimal User Profile Menu */}
          <div ref={profileRef} className="relative">
            <button
              onClick={() => setIsProfileOpen(!isProfileOpen)}
              type="button"
              aria-label="User profile menu"
              className="flex items-center gap-2 p-1 pr-2 rounded-full border border-slate-200/80 dark:border-white/10 bg-white dark:bg-white/5 hover:border-[#16865A]/40 dark:hover:border-[#13C995]/40 transition cursor-pointer"
            >
              <StudentAvatar
                name={displayName}
                avatarUrl={profile?.avatar_url}
                avatarType={profile?.avatar_type}
                sizeClass="h-7 w-7"
                textClass="text-xs"
              />
              <span className="hidden md:inline text-xs font-semibold text-[#0F1E28] dark:text-slate-100 truncate max-w-[96px]">
                {displayName}
              </span>
              <svg className="w-3.5 h-3.5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            {isProfileOpen && (
              <div className="absolute right-0 mt-2 w-60 rounded-2xl bg-white dark:bg-[#0F1B2E] border border-slate-200 dark:border-white/10 shadow-xl p-2 z-50">
                <div className="p-2.5 border-b border-slate-100 dark:border-white/10">
                  <p className="text-xs font-bold text-[#0F1E28] dark:text-white truncate">
                    {displayName}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {user?.email || `${studentBranch} Student`}
                  </p>
                  <span className="mt-2 inline-block text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-[#13C995]/15 text-[#0B7650] dark:text-[#13C995]">
                    {isPro ? "CampusGrow Pro" : "Starter Plan"}
                  </span>
                </div>

                <div className="py-1 space-y-0.5 text-xs font-medium text-[#0F1E28] dark:text-slate-200">
                  <Link
                    href="/profile"
                    onClick={() => setIsProfileOpen(false)}
                    className="block px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-white/5 transition"
                  >
                    Student Profile &amp; Portfolio
                  </Link>
                  <Link
                    href="/progress"
                    onClick={() => setIsProfileOpen(false)}
                    className="block px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-white/5 transition"
                  >
                    Detailed Progress Logs
                  </Link>
                  <Link
                    href="/subscription"
                    onClick={() => setIsProfileOpen(false)}
                    className="block px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-white/5 transition"
                  >
                    Subscription &amp; CG Points
                  </Link>
                  <Link
                    href="/reminders"
                    onClick={() => setIsProfileOpen(false)}
                    className="block px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-white/5 transition"
                  >
                    Study Reminders
                  </Link>
                  <Link
                    href="/settings"
                    onClick={() => setIsProfileOpen(false)}
                    className="block px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-white/5 transition"
                  >
                    Settings
                  </Link>
                  <Link
                    href="/admin"
                    onClick={() => setIsProfileOpen(false)}
                    className="block px-3 py-2 rounded-xl text-[#0B7650] dark:text-[#13C995] hover:bg-emerald-50/60 dark:hover:bg-[#13C995]/10 transition"
                  >
                    Curriculum Admin CMS
                  </Link>
                </div>

                <div className="pt-1 border-t border-slate-100 dark:border-white/10">
                  <button
                    onClick={async () => {
                      setIsProfileOpen(false);
                      await signOut();
                      window.location.replace("/");
                    }}
                    type="button"
                    className="w-full px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition text-left cursor-pointer"
                  >
                    Sign Out
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
