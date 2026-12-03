"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import AppSidebar from "@/components/AppSidebar";
import TopNavigation from "@/components/TopNavigation";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  useEffect(() => {
    try {
      const saved = localStorage.getItem("campusgrow_theme");
      const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
      const initial = saved === "dark" || saved === "light" ? saved : prefersDark ? "dark" : "light";
      if (initial === "dark") {
        document.documentElement.classList.add("dark");
        document.documentElement.classList.remove("light");
        document.documentElement.style.colorScheme = "dark";
      } else {
        document.documentElement.classList.remove("dark");
        document.documentElement.classList.add("light");
        document.documentElement.style.colorScheme = "light";
      }
    } catch {
      // ignore
    }
  }, []);

  // Login, full-screen Onboarding/Assessment, and public Landing Page hide the app sidebar shell
  const noSidebarRoutes = ["/login", "/onboarding", "/assessment"];
  const hideSidebar = pathname === "/" || noSidebarRoutes.some((route) => pathname.startsWith(route));

  if (hideSidebar) {
    return <>{children}</>;
  }

  const isIdeRoute =
    pathname.startsWith("/terminal") ||
    pathname.startsWith("/project-hub") ||
    pathname.startsWith("/workspace");

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden bg-[#E8F5E9] dark:bg-[#070E0C] text-[#102B24] dark:text-slate-100 flex flex-col lg:flex-row antialiased font-sans transition-colors duration-250">
      <AppSidebar />
      <div
        className={`flex-1 min-w-0 flex flex-col ${
          isIdeRoute
            ? "h-screen overflow-hidden"
            : "lg:h-screen lg:overflow-y-auto overflow-x-hidden"
        }`}
      >
        {!isIdeRoute && <TopNavigation />}
        <main className="flex-1 min-w-0 flex flex-col">
          {children}
        </main>
      </div>
    </div>
  );
}
