"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import BrandLogo from "@/components/BrandLogo";
import { useSupabaseUser } from "@/hooks/useSupabaseUser";

interface AppSidebarProps {
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export default function AppSidebar({
  mobileOpen = false,
  onCloseMobile,
}: AppSidebarProps) {
  const pathname = usePathname();
  const { user, profile, isPro } = useSupabaseUser();

  const [studentName, setStudentName] = useState("Student");
  const [studentMeta, setStudentMeta] = useState("Engineering");
  const [isCollapsed, setIsCollapsed] = useState(false);

  const isStudioActive =
    pathname.startsWith("/studio") ||
    pathname.startsWith("/project-hub") ||
    pathname.startsWith("/agentkit") ||
    pathname.startsWith("/workspace") ||
    pathname.startsWith("/terminal") ||
    pathname.startsWith("/projects") ||
    pathname.startsWith("/quiz") ||
    pathname.startsWith("/community");

  const [isStudioOpen, setIsStudioOpen] = useState(true);

  useEffect(() => {
    if (isStudioActive) setIsStudioOpen(true);
  }, [isStudioActive]);

  useEffect(() => {
    try {
      const savedCollapsed = localStorage.getItem("campusgrow_sidebar_collapsed");
      if (savedCollapsed === "true") {
        setIsCollapsed(true);
      }
      const saved = localStorage.getItem("studentData");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.name?.trim()) setStudentName(parsed.name.trim());
        const branch = parsed.branch ? String(parsed.branch).toUpperCase() : "";
        const year = parsed.year ? String(parsed.year) : "";
        if (branch || year) {
          setStudentMeta([branch, year].filter(Boolean).join(" · "));
        }
      }
    } catch {
      // Ignore storage read error
    }
  }, []);

  const toggleCollapse = () => {
    const next = !isCollapsed;
    setIsCollapsed(next);
    try {
      localStorage.setItem("campusgrow_sidebar_collapsed", String(next));
    } catch {
      // ignore
    }
  };

  const displayName =
    profile?.name?.trim() ||
    (user?.user_metadata?.name as string | undefined) ||
    studentName;
  const displayMeta =
    [profile?.branch?.toUpperCase(), profile?.year].filter(Boolean).join(" · ") ||
    studentMeta;

  const navItems = [
    {
      label: "Overview",
      href: "/dashboard",
      isActive: pathname === "/dashboard" || pathname === "/progress",
      icon: (
        <svg className="w-[18px] h-[18px] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <rect width="7" height="9" x="3" y="3" rx="1.5" />
          <rect width="7" height="5" x="14" y="3" rx="1.5" />
          <rect width="7" height="9" x="14" y="12" rx="1.5" />
          <rect width="7" height="5" x="3" y="16" rx="1.5" />
        </svg>
      ),
    },
    {
      label: "Learning Hub",
      href: "/learning-hub",
      isActive:
        pathname.startsWith("/learning-hub") ||
        pathname.startsWith("/courses") ||
        pathname.startsWith("/explore") ||
        pathname.startsWith("/lessons") ||
        pathname.startsWith("/year"),
      icon: (
        <svg className="w-[18px] h-[18px] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
          />
        </svg>
      ),
    },
    {
      label: "AI Mentor",
      href: "/mentor",
      isActive: pathname.startsWith("/mentor"),
      icon: (
        <svg className="w-[18px] h-[18px] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
        </svg>
      ),
    },
    {
      label: "Studio",
      href: "/studio",
      isActive: isStudioActive,
      icon: (
        <svg className="w-[18px] h-[18px] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
        </svg>
      ),
      subItems: [
        {
          label: "Project Hub",
          href: "/project-hub",
          isActive:
            pathname.startsWith("/project-hub") ||
            pathname.startsWith("/agentkit") ||
            pathname.startsWith("/projects"),
        },
        {
          label: "Workspace",
          href: "/workspace",
          isActive: pathname.startsWith("/workspace") || pathname.startsWith("/terminal"),
        },
        {
          label: "Quiz Center",
          href: "/quiz",
          isActive: pathname.startsWith("/quiz"),
        },
        {
          label: "Community",
          href: "/community",
          isActive: pathname.startsWith("/community"),
        },
      ],
    },
    {
      label: "Role Explorer",
      href: "/discover-role",
      isActive:
        pathname.startsWith("/discover-role") ||
        pathname.startsWith("/career") ||
        pathname.startsWith("/interview") ||
        pathname.startsWith("/resume"),
      icon: (
        <svg className="w-[18px] h-[18px] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
        </svg>
      ),
    },
    {
      label: "Live Cohorts",
      href: "/cohorts",
      isActive: pathname.startsWith("/cohorts"),
      icon: (
        <svg className="w-[18px] h-[18px] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
        </svg>
      ),
    },
    {
      label: "Subscription and Credits",
      href: "/subscription",
      isActive: pathname.startsWith("/subscription"),
      icon: (
        <svg className="w-[18px] h-[18px] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
        </svg>
      ),
    },
    {
      label: "Settings",
      href: "/settings",
      isActive: pathname.startsWith("/settings"),
      icon: (
        <svg className="w-[18px] h-[18px] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      ),
    },
  ];

  const renderNavLinks = (collapsedDesktop: boolean) => (
    <nav className="space-y-1">
      {navItems.map((item) => {
        if (collapsedDesktop) {
          return (
            <Link
              key={item.href}
              href={item.href}
              title={item.label}
              className={`flex items-center justify-center h-10 w-10 mx-auto rounded-xl transition-all ${
                item.isActive
                  ? "bg-emerald-500/15 dark:bg-[#13C995]/20 text-[#0B7650] dark:text-[#13C995] border border-emerald-500/30 dark:border-[#13C995]/40 shadow-2xs"
                  : "text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-white/5 hover:text-[#0F1E28] dark:hover:text-white border border-transparent"
              }`}
            >
              {item.icon}
            </Link>
          );
        }

        return (
          <div key={item.href} className="space-y-1">
            {item.subItems ? (
              <>
                <div
                  className={`group flex items-center justify-between px-3 py-2.5 rounded-xl text-[13px] transition-all ${
                    item.isActive
                      ? "bg-emerald-500/10 dark:bg-[#13C995]/15 text-[#0B7650] dark:text-[#13C995] font-semibold border border-emerald-500/25 dark:border-[#13C995]/30 shadow-2xs"
                      : "text-slate-600 dark:text-slate-300 hover:text-[#0F1E28] dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-white/5 font-medium border border-transparent"
                  }`}
                >
                  <Link
                    href={item.href}
                    onClick={onCloseMobile}
                    className="flex items-center gap-3 min-w-0 flex-1"
                  >
                    <span
                      className={`transition-colors ${
                        item.isActive
                          ? "text-[#16865A] dark:text-[#13C995]"
                          : "text-slate-500 dark:text-slate-400 group-hover:text-[#0F1E28] dark:group-hover:text-white"
                      }`}
                    >
                      {item.icon}
                    </span>
                    <span className="whitespace-nowrap">{item.label}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => setIsStudioOpen((v) => !v)}
                    aria-label={isStudioOpen ? "Collapse Studio menu" : "Expand Studio menu"}
                    className="p-1 rounded-md text-slate-400 hover:text-[#0F1E28] dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/10 transition cursor-pointer"
                  >
                    <svg
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${
                        isStudioOpen ? "rotate-180" : ""
                      }`}
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2}
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>
                </div>

                {isStudioOpen && (
                  <div className="ml-5 pl-3 border-l border-slate-200 dark:border-white/10 space-y-0.5 py-0.5">
                    {item.subItems.map((sub) => (
                      <Link
                        key={sub.href}
                        href={sub.href}
                        onClick={onCloseMobile}
                        className={`block px-3 py-1.5 rounded-lg text-xs transition-all whitespace-nowrap ${
                          sub.isActive
                            ? "bg-emerald-500/10 dark:bg-[#13C995]/15 text-[#0B7650] dark:text-[#13C995] font-semibold"
                            : "text-slate-600 dark:text-slate-400 hover:text-[#0F1E28] dark:hover:text-white hover:bg-slate-100/70 dark:hover:bg-white/5 font-medium"
                        }`}
                      >
                        {sub.label}
                      </Link>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <Link
                href={item.href}
                onClick={onCloseMobile}
                className={`group flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] transition-all ${
                  item.isActive
                    ? "bg-emerald-500/10 dark:bg-[#13C995]/15 text-[#0B7650] dark:text-[#13C995] font-semibold border border-emerald-500/25 dark:border-[#13C995]/30 shadow-2xs"
                    : "text-slate-600 dark:text-slate-300 hover:text-[#0F1E28] dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-white/5 font-medium border border-transparent"
                }`}
              >
                <span
                  className={`transition-colors ${
                    item.isActive
                      ? "text-[#16865A] dark:text-[#13C995]"
                      : "text-slate-500 dark:text-slate-400 group-hover:text-[#0F1E28] dark:group-hover:text-white"
                  }`}
                >
                  {item.icon}
                </span>
                <span className="whitespace-nowrap">{item.label}</span>
              </Link>
            )}
          </div>
        );
      })}
    </nav>
  );

  const profileFooter = (collapsedDesktop: boolean) => (
    <div className="pt-4 mt-4 border-t border-slate-200/80 dark:border-white/10">
      {collapsedDesktop ? (
        <Link
          href="/profile"
          title={`${displayName} · ${displayMeta}`}
          className="flex items-center justify-center"
        >
          <div className="h-9 w-9 rounded-full bg-emerald-100 dark:bg-[#13C995]/20 border border-emerald-300/70 dark:border-[#13C995]/40 flex items-center justify-center font-bold text-[#0B7650] dark:text-[#13C995] text-xs hover:scale-105 transition">
            {displayName.charAt(0).toUpperCase()}
          </div>
        </Link>
      ) : (
        <Link
          href="/profile"
          onClick={onCloseMobile}
          className="flex items-center gap-3 p-2 rounded-2xl hover:bg-slate-100/80 dark:hover:bg-white/5 border border-transparent hover:border-slate-200/80 dark:hover:border-white/10 transition"
        >
          <div className="h-9 w-9 rounded-full bg-emerald-100 dark:bg-[#13C995]/20 border border-emerald-300/70 dark:border-[#13C995]/40 flex items-center justify-center font-bold text-[#0B7650] dark:text-[#13C995] text-xs shrink-0">
            {displayName.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1.5">
              <p className="text-xs font-semibold text-[#0F1E28] dark:text-white truncate">
                {displayName}
              </p>
              <span
                className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded ${
                  isPro
                    ? "bg-emerald-100 dark:bg-[#13C995]/20 text-[#0B7650] dark:text-[#13C995]"
                    : "bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300"
                }`}
              >
                {isPro ? "PRO" : "FREE"}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
              {displayMeta}
            </p>
          </div>
        </Link>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col justify-between shrink-0 h-screen sticky top-0 overflow-y-auto z-30 bg-white/85 dark:bg-[#0B1524]/90 backdrop-blur-xl border-r border-slate-200/80 dark:border-white/10 transition-all duration-200 ${
          isCollapsed ? "w-[74px] px-3 py-5" : "w-64 px-4 py-5"
        }`}
      >
        <div>
          <div className="flex items-center justify-between mb-6 px-1">
            {!isCollapsed ? (
              <>
                <BrandLogo subtitle="My Learning Space" href="/dashboard" />
                <button
                  onClick={toggleCollapse}
                  type="button"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition cursor-pointer"
                  title="Collapse sidebar"
                  aria-label="Collapse sidebar"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
                  </svg>
                </button>
              </>
            ) : (
              <div className="flex flex-col items-center w-full gap-2">
                <button
                  onClick={toggleCollapse}
                  type="button"
                  className="relative h-9 w-9 overflow-hidden rounded-xl border border-emerald-500/30 bg-emerald-50 dark:bg-[#13C995]/15 cursor-pointer flex items-center justify-center"
                  title="Expand sidebar"
                  aria-label="Expand sidebar"
                >
                  <Image
                    src="/campusgrow-icon.png"
                    alt="CampusGrow"
                    fill
                    className="object-cover"
                    priority
                  />
                </button>
              </div>
            )}
          </div>

          {renderNavLinks(isCollapsed)}
        </div>

        {profileFooter(isCollapsed)}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full bg-white dark:bg-[#0B1524] border-r border-slate-200 dark:border-white/10 p-5 flex flex-col justify-between overflow-y-auto shadow-2xl">
            <div>
              <div className="flex items-center justify-between mb-6">
                <BrandLogo subtitle="My Learning Space" href="/dashboard" />
                <button
                  onClick={onCloseMobile}
                  type="button"
                  aria-label="Close navigation"
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              {renderNavLinks(false)}
            </div>
            {profileFooter(false)}
          </aside>
        </div>
      )}
    </>
  );
}
