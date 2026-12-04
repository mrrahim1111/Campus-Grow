"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useSupabaseUser } from "@/hooks/useSupabaseUser";
import UpgradeModal from "@/components/UpgradeModal";
import AmbientBackground from "@/components/AmbientBackground";
import StudentAvatar from "@/components/StudentAvatar";
import CGPointsIcon from "@/components/CGPointsIcon";
import {
  getDailyProgressLogs,
  getAllCompletedLessonsProgress,
  getOverallProgressStats,
  getLastVisitedLesson,
  getStartedLessonIds,
  logDailyCheckIn,
  DailyProgressLog,
  LessonProgressRecord,
  LastVisitedLesson,
} from "@/lib/progress";
import {
  resolveContinueLearning,
  computeSkillDevelopment,
  computeWeeklyActivity,
  computeLearningRecommendations,
} from "@/lib/dashboardData";

export interface CampusBadge {
  id: string;
  title: string;
  tier: "Gold" | "Diamond" | "Platinum" | "Silver";
  category: "Systems" | "Algorithms" | "Career" | "Academics" | "Projects" | "Habit";
  icon: string;
  description: string;
  requirement: string;
  isOwned: boolean;
  unlockedAt?: string;
  progressPercent: number;
  skills: string[];
}

interface RecentIdeProject {
  id: string;
  title: string;
  primary_language: string;
  status: string;
  updated_at: string;
}

interface DiagnosticSnapshot {
  score?: number;
  total?: number;
  percentage?: number;
  tier?: string;
  weakAreas?: string[];
}

function formatStudyDuration(totalMinutes: number): string {
  if (!totalMinutes || totalMinutes <= 0) return "0m";
  if (totalMinutes < 60) return `${totalMinutes}m`;
  const hrs = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
}

export default function DashboardPage() {
  const { user, profile, isPro, loading: authLoading } = useSupabaseUser();

  // Student identity
  const [studentName, setStudentName] = useState("Learner");
  const [studentYear, setStudentYear] = useState("1st Year");
  const [studentBranch, setStudentBranch] = useState("CSE");
  const [studentCollege, setStudentCollege] = useState("");
  const [studentGoal, setStudentGoal] = useState("Placement Prep");
  const [studentInterests, setStudentInterests] = useState<string[]>([]);
  const [nextReminder, setNextReminder] = useState<{
    title: string;
    subject: string;
    displayLabel: string;
  } | null>(null);

  // Telemetry & Loading states
  const [mounted, setMounted] = useState(false);
  const [creditsLoading, setCreditsLoading] = useState(true);
  const [creditBalance, setCreditBalance] = useState<number | null>(null);
  const [creditPlan, setCreditPlan] = useState<string>("free");
  const [recentProjects, setRecentProjects] = useState<RecentIdeProject[]>([]);
  const [diagnosticData, setDiagnosticData] = useState<DiagnosticSnapshot | null>(null);

  // Real progress state
  const [dailyLogs, setDailyLogs] = useState<DailyProgressLog[]>([]);
  const [completedLessonsList, setCompletedLessonsList] = useState<LessonProgressRecord[]>([]);
  const [lastVisited, setLastVisited] = useState<LastVisitedLesson | null>(null);
  const [startedLessonIds, setStartedLessonIds] = useState<Record<string, string>>({});
  const [overallStats, setOverallStats] = useState({
    completedCount: 0,
    totalLessons: 20,
    percentage: 0,
    avgQuizScore: 0,
    fiveStarCount: 0,
    currentStreakDays: 0,
    totalStudyMinutes: 0,
  });
  const [checkedInToday, setCheckedInToday] = useState(false);
  const [selectedDayIdx, setSelectedDayIdx] = useState<number>(6); // Today (rightmost in 7-day chart)

  // Modals preserved
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [showBadgesModal, setShowBadgesModal] = useState(false);
  const [badgesFilter, setBadgesFilter] = useState<"all" | "owned" | "locked">("all");

  const refreshProgressData = () => {
    try {
      const logs = getDailyProgressLogs(7);
      setDailyLogs(logs);
      const completedRecords = getAllCompletedLessonsProgress();
      setCompletedLessonsList(completedRecords);
      setLastVisited(getLastVisitedLesson());
      setStartedLessonIds(getStartedLessonIds());
      const stats = getOverallProgressStats();
      setOverallStats(stats);

      const todayLog = logs[0];
      const hasTodayLog = Boolean(
        todayLog && (todayLog.goalMet || todayLog.lessonsCompleted.length > 0)
      );
      setCheckedInToday(hasTodayLog);
    } catch {
      // Ignore storage read errors
    }
  };

  useEffect(() => {
    setMounted(true);

    try {
      const saved = localStorage.getItem("studentData");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.name?.trim()) setStudentName(parsed.name.trim());
        if (parsed.year?.trim()) setStudentYear(parsed.year.trim());
        if (parsed.branch?.trim()) setStudentBranch(parsed.branch.trim().toUpperCase());
        if (parsed.college?.trim()) setStudentCollege(parsed.college.trim());
        if (parsed.goal?.trim()) setStudentGoal(parsed.goal.trim());
        if (Array.isArray(parsed.interests)) setStudentInterests(parsed.interests);
      }
      const diagRaw = localStorage.getItem("diagnosticAssessment");
      if (diagRaw) {
        const parsedDiag = JSON.parse(diagRaw);
        if (parsedDiag && typeof parsedDiag === "object") {
          setDiagnosticData(parsedDiag);
        }
      }
    } catch {
      // Ignore storage parse error
    }

    refreshProgressData();

    // Load authenticated profile & latest diagnostic from Supabase when available
    try {
      const supabase = createClient();
      supabase.auth.getUser().then(({ data: { user: authUser } }) => {
        if (!authUser) return;
        const metaName = authUser.user_metadata?.name;
        if (metaName) setStudentName(metaName);

        supabase
          .from("assessments")
          .select("score, total, percentage, tier")
          .eq("user_id", authUser.id)
          .order("created_at", { ascending: false })
          .limit(1)
          .then(({ data }) => {
            if (data && data[0]) {
              setDiagnosticData(data[0]);
            }
          });
      });
    } catch {
      // Ignore auth error
    }

    // Load real credit balance
    fetch("/api/credits", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.wallet) {
          setCreditBalance(data.wallet.balance);
          setCreditPlan(data.wallet.plan || "free");
        }
      })
      .catch(() => {
        // Ignore telemetry error
      })
      .finally(() => setCreditsLoading(false));

    // Load upcoming study reminder
    fetch("/api/reminders", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.nextUpcoming?.reminder) {
          setNextReminder({
            title: data.nextUpcoming.reminder.title,
            subject: data.nextUpcoming.reminder.subject,
            displayLabel: data.nextUpcoming.displayLabel,
          });
        }
      })
      .catch(() => {
        // Ignore unauthenticated/unavailable reminders
      });

    // Load real Project Hub saved projects
    fetch("/api/project-hub/projects", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data?.projects)) {
          setRecentProjects(data.projects.slice(0, 3));
        }
      })
      .catch(() => {
        // Ignore unauthenticated/unavailable projects
      });
  }, []);

  const handleCheckInToday = () => {
    logDailyCheckIn("Daily learning session check-in");
    setCheckedInToday(true);
    refreshProgressData();
  };

  // Resolve authentic display metadata
  const effectiveName =
    profile?.name?.trim() ||
    (user?.user_metadata?.name as string | undefined)?.trim() ||
    studentName;
  const effectiveBranch = profile?.branch?.trim().toUpperCase() || studentBranch;
  const effectiveYear = profile?.year?.trim() || studentYear;
  const effectiveCollege = profile?.college_name?.trim() || studentCollege;

  // Derived real metrics & recommendations
  const continueState = useMemo(
    () =>
      resolveContinueLearning({
        branch: effectiveBranch,
        year: effectiveYear,
        goal: studentGoal,
        interests: studentInterests,
        completedRecords: completedLessonsList,
        lastVisited,
      }),
    [effectiveBranch, effectiveYear, studentGoal, studentInterests, completedLessonsList, lastVisited]
  );

  const skillSummary = useMemo(
    () =>
      computeSkillDevelopment({
        completedRecords: completedLessonsList,
        startedLessonIds,
        diagnosticAssessment: diagnosticData,
      }),
    [completedLessonsList, startedLessonIds, diagnosticData]
  );

  const weeklyPoints = useMemo(() => computeWeeklyActivity(dailyLogs), [dailyLogs]);

  const recommendations = useMemo(
    () =>
      computeLearningRecommendations({
        branch: effectiveBranch,
        year: effectiveYear,
        goal: studentGoal,
        interests: studentInterests,
        completedRecords: completedLessonsList,
        activeLessonId: continueState.lessonId,
      }),
    [effectiveBranch, effectiveYear, studentGoal, studentInterests, completedLessonsList, continueState.lessonId]
  );

  // Real weekly totals & monthly goal computed directly from actual logs
  const weeklyTotalMinutes = weeklyPoints.reduce((acc, p) => acc + p.minutes, 0);
  const maxWeeklyMinutes = Math.max(30, ...weeklyPoints.map((p) => p.minutes));
  const selectedDay = weeklyPoints[selectedDayIdx] || weeklyPoints[weeklyPoints.length - 1];

  const currentMonthName = useMemo(
    () => new Date().toLocaleString("default", { month: "long" }),
    []
  );
  const currentMonthPrefix = useMemo(() => new Date().toISOString().slice(0, 7), []);
  const monthCompletedCount = useMemo(
    () =>
      completedLessonsList.filter((rec) =>
        (rec.dateEnded || "").startsWith(currentMonthPrefix)
      ).length,
    [completedLessonsList, currentMonthPrefix]
  );
  const monthTargetGoal = 12;
  const monthTargetPercent = Math.min(
    100,
    Math.round((monthCompletedCount / monthTargetGoal) * 100)
  );
  const monthMinutes = useMemo(
    () =>
      completedLessonsList
        .filter((rec) => (rec.dateEnded || "").startsWith(currentMonthPrefix))
        .reduce((acc, r) => acc + r.durationMinutes, 0),
    [completedLessonsList, currentMonthPrefix]
  );

  // Dynamic milestones/badges derived honestly from student records
  const badges: CampusBadge[] = useMemo(() => {
    const cCount = overallStats.completedCount;
    const streak = overallStats.currentStreakDays;
    const fiveStars = overallStats.fiveStarCount;
    const projCount = recentProjects.length;
    const hasDiagnostic = Boolean(diagnosticData);

    return [
      {
        id: "first-lesson",
        title: "First Module Mastered",
        tier: "Silver",
        category: "Academics",
        icon: "🎯",
        description: "Complete your first structured engineering lesson and knowledge check.",
        requirement: "Complete 1 lesson in Learning Hub.",
        isOwned: cCount >= 1,
        progressPercent: Math.min(100, cCount * 100),
        skills: ["Core Foundations", "Active Recall"],
      },
      {
        id: "consistency-3",
        title: "Consistency Spark",
        tier: "Gold",
        category: "Habit",
        icon: "🔥",
        description: "Maintain daily engineering practice across 3 consecutive days.",
        requirement: "Reach a 3-day learning streak.",
        isOwned: streak >= 3,
        progressPercent: Math.min(100, Math.round((streak / 3) * 100)),
        skills: ["Daily Habit", "Momentum"],
      },
      {
        id: "quiz-mastery",
        title: "Assessment Ace",
        tier: "Gold",
        category: "Academics",
        icon: "🧠",
        description: "Achieve top-tier quiz mastery across an engineering module.",
        requirement: "Earn 5/5 rating on any lesson quiz.",
        isOwned: fiveStars >= 1,
        progressPercent: Math.min(100, fiveStars * 100),
        skills: ["Precision", "Debugging", "Code Tracing"],
      },
      {
        id: "ide-builder",
        title: "Project Hub Builder",
        tier: "Platinum",
        category: "Projects",
        icon: "🚀",
        description: "Build and save a real multi-file project inside Project Hub IDE.",
        requirement: "Create and save 1 project in Project Hub.",
        isOwned: projCount >= 1,
        progressPercent: Math.min(100, projCount * 100),
        skills: ["Architecture", "IDE Agent", "Testing"],
      },
      {
        id: "diagnostic-calibrated",
        title: "Skill Baseline Calibrated",
        tier: "Silver",
        category: "Career",
        icon: "🧭",
        description: "Establish an engineering readiness baseline via diagnostic evaluation.",
        requirement: "Complete the Diagnostic Skill Assessment.",
        isOwned: hasDiagnostic,
        progressPercent: hasDiagnostic ? 100 : 0,
        skills: ["Self-Assessment", "Roadmap Alignment"],
      },
      {
        id: "curriculum-scholar",
        title: "Track Finisher",
        tier: "Diamond",
        category: "Systems",
        icon: "💎",
        description: "Complete 10 core engineering lessons across CS tracks.",
        requirement: "Complete 10 lessons in Learning Hub.",
        isOwned: cCount >= 10,
        progressPercent: Math.min(100, Math.round((cCount / 10) * 100)),
        skills: ["CS Fundamentals", "Depth", "Consistency"],
      },
    ];
  }, [overallStats, recentProjects.length, diagnosticData]);

  const ownedBadgesCount = badges.filter((b) => b.isOwned).length;
  const recentCompleted = completedLessonsList.slice(0, 4);

  return (
    <AmbientBackground intensity="dashboard">
      <div className="w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
        {/* ── 1. WELCOME SECTION ─────────────────────────────────────────── */}
        <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-5 pt-1">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#16865A] dark:text-[#13C995]">
              {effectiveBranch} Engineering · {effectiveYear}
              {effectiveCollege ? ` · ${effectiveCollege}` : ""}
            </p>
            <div className="flex items-center gap-3.5">
              <StudentAvatar
                name={effectiveName}
                avatarUrl={profile?.avatar_url}
                avatarType={profile?.avatar_type}
                sizeClass="h-12 w-12"
                textClass="text-sm"
              />
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F1E28] dark:text-white">
                {authLoading && !mounted ? (
                  <span className="inline-block h-8 w-56 rounded-lg bg-slate-200/70 dark:bg-white/10 animate-pulse" />
                ) : (
                  `Welcome back, ${effectiveName}`
                )}
              </h1>
            </div>
            <p className="text-sm text-[#4B6370] dark:text-slate-400 max-w-xl">
              {continueState.mode === "continue"
                ? `Active in ${continueState.subject} — pick up cleanly where you left off or review your progress.`
                : `Your ${effectiveBranch} workspace is ready. Start your first guided module or ask AI Mentor to plan today's study session.`}
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleCheckInToday}
                disabled={checkedInToday}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  checkedInToday
                    ? "bg-emerald-50 dark:bg-[#13C995]/15 text-[#0B7650] dark:text-[#13C995] border border-emerald-200/80 dark:border-[#13C995]/30 cursor-default"
                    : "bg-[#16865A] hover:bg-[#0B7650] dark:bg-[#13C995] dark:hover:bg-[#10B981] text-white dark:text-[#08111E] shadow-xs"
                }`}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-current" />
                <span>
                  {checkedInToday
                    ? `Checked in today · ${overallStats.currentStreakDays}d streak`
                    : "Check in today"}
                </span>
              </button>
              <Link
                href="/learning-hub"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200/90 dark:border-white/10 bg-white/80 dark:bg-white/5 text-[#0F1E28] dark:text-slate-200 hover:border-[#16865A]/40 dark:hover:border-[#13C995]/40 transition"
              >
                Browse Curriculum →
              </Link>
              <Link
                href="/reminders"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200/90 dark:border-white/10 bg-white/80 dark:bg-white/5 text-[#0F1E28] dark:text-slate-200 hover:border-[#16865A]/40 dark:hover:border-[#13C995]/40 transition"
              >
                {nextReminder ? `⏰ ${nextReminder.displayLabel}` : "⏰ Study Reminders"}
              </Link>
            </div>
          </div>

          <div className="flex flex-col items-start sm:items-end gap-2 self-start sm:self-end text-xs text-[#4B6370] dark:text-slate-400">
            <Link
              href="/subscription"
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/80 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 hover:border-[#16865A]/40 transition"
            >
              <CGPointsIcon className="w-3.5 h-3.5" />
              <span className="font-semibold text-[#0F1E28] dark:text-slate-200 font-mono">
                {creditBalance !== null ? `${creditBalance} CG Points` : "CG Points"}
              </span>
            </Link>
            {nextReminder && (
              <Link
                href="/reminders"
                className="text-[11px] text-[#4B6370] dark:text-slate-400 hover:text-[#16865A] dark:hover:text-[#13C995] transition"
              >
                Next reminder: <strong className="font-medium text-[#0F1E28] dark:text-slate-200">{nextReminder.title}</strong>
              </Link>
            )}
          </div>
        </section>

        {/* ── 2. FEATURED CONTINUE LEARNING CARD ─────────────────────────── */}
        <section>
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0B1E2D] via-[#0F2A36] to-[#0D3B2E] text-white p-6 sm:p-8 border border-white/10 shadow-[0_20px_50px_-15px_rgba(11,30,45,0.4)]">
            {/* Subtle soft ambient glow */}
            <div
              className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-[#13C995]/20 blur-3xl"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute -bottom-24 left-1/4 h-56 w-56 rounded-full bg-[#38BDF8]/15 blur-3xl"
              aria-hidden="true"
            />

            <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-3 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-emerald-300/90">
                  <span className="uppercase tracking-wider text-[11px] font-semibold">
                    {continueState.mode === "continue" ? "Continue Learning" : "Start Learning"}
                  </span>
                  <span className="text-white/30">·</span>
                  <span className="text-slate-200">{continueState.subject}</span>
                  <span className="text-white/30">·</span>
                  <span className="text-sky-300">{continueState.moduleTitle}</span>
                </div>

                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                  {continueState.lessonTitle}
                </h2>

                <p className="text-sm text-slate-300 leading-relaxed">
                  {continueState.description}
                </p>

                <div className="pt-2 space-y-2 max-w-md">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-300 font-medium">
                      Module Track Progress ({continueState.trackCompletedCount} of{" "}
                      {continueState.trackTotalCount} lessons)
                    </span>
                    <span className="font-mono font-semibold text-emerald-300">
                      {continueState.trackPercent}%
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#13C995] to-[#38BDF8] transition-all duration-500"
                      style={{ width: `${continueState.trackPercent}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-3 shrink-0">
                <Link
                  href={continueState.route}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#13C995] hover:bg-[#10B981] text-[#07141A] font-bold text-sm shadow-lg shadow-emerald-950/30 transition"
                >
                  <span>
                    {continueState.mode === "continue"
                      ? "Continue Learning"
                      : "Start Learning"}
                  </span>
                  <span>→</span>
                </Link>
                <span className="text-xs text-slate-300/80 text-center lg:text-right">
                  {continueState.duration}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* ── 3. PROGRESS OVERVIEW (4 CONSISTENT METRIC CARDS) ───────────── */}
        <section aria-label="Progress Overview">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <button
              type="button"
              onClick={() => setShowHistoryModal(true)}
              className="text-left rounded-2xl bg-white/90 dark:bg-[#0F1B2E]/90 backdrop-blur-md border border-slate-200/80 dark:border-white/10 hover:border-[#16865A]/40 dark:hover:border-[#13C995]/40 p-5 shadow-xs hover:shadow-md transition flex flex-col justify-between min-h-[116px] cursor-pointer"
            >
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                <span className="text-xs font-medium">Lessons Completed</span>
                <svg className="w-4 h-4 text-[#16865A] dark:text-[#13C995]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div className="mt-3">
                <p className="text-2xl font-bold tracking-tight text-[#0F1E28] dark:text-white font-mono">
                  {overallStats.completedCount}
                  <span className="text-sm font-normal text-slate-400 dark:text-slate-500">
                    {" "}
                    / {overallStats.totalLessons}
                  </span>
                </p>
                <p className="text-xs text-[#4B6370] dark:text-slate-400 mt-1">
                  {overallStats.completedCount > 0
                    ? "View completion log"
                    : "No lessons completed yet"}
                </p>
              </div>
            </button>

            <div className="rounded-2xl bg-white/90 dark:bg-[#0F1B2E]/90 backdrop-blur-md border border-slate-200/80 dark:border-white/10 hover:border-[#16865A]/40 dark:hover:border-[#13C995]/40 p-5 shadow-xs hover:shadow-md transition flex flex-col justify-between min-h-[116px]">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                <span className="text-xs font-medium">Learning Streak</span>
                <svg className="w-4 h-4 text-[#16865A] dark:text-[#13C995]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
              </div>
              <div className="mt-3">
                <p className="text-2xl font-bold tracking-tight text-[#0F1E28] dark:text-white font-mono">
                  {overallStats.currentStreakDays}{" "}
                  <span className="text-sm font-normal text-slate-400 dark:text-slate-500">
                    {overallStats.currentStreakDays === 1 ? "day" : "days"}
                  </span>
                </p>
                <p className="text-xs text-[#4B6370] dark:text-slate-400 mt-1">
                  {overallStats.currentStreakDays > 0
                    ? "Consecutive active study"
                    : "Check in to begin streak"}
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-white/90 dark:bg-[#0F1B2E]/90 backdrop-blur-md border border-slate-200/80 dark:border-white/10 hover:border-[#16865A]/40 dark:hover:border-[#13C995]/40 p-5 shadow-xs hover:shadow-md transition flex flex-col justify-between min-h-[116px]">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                <span className="text-xs font-medium">Quiz Accuracy</span>
                <svg className="w-4 h-4 text-[#16865A] dark:text-[#13C995]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </div>
              <div className="mt-3">
                <p className="text-2xl font-bold tracking-tight text-[#0F1E28] dark:text-white font-mono">
                  {overallStats.completedCount > 0 && overallStats.avgQuizScore > 0
                    ? `${overallStats.avgQuizScore}%`
                    : "—"}
                </p>
                <p className="text-xs text-[#4B6370] dark:text-slate-400 mt-1">
                  {overallStats.completedCount > 0 && overallStats.avgQuizScore > 0
                    ? `Across ${overallStats.completedCount} completed module${overallStats.completedCount === 1 ? "" : "s"}`
                    : "No quizzes scored yet"}
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-white/90 dark:bg-[#0F1B2E]/90 backdrop-blur-md border border-slate-200/80 dark:border-white/10 hover:border-[#16865A]/40 dark:hover:border-[#13C995]/40 p-5 shadow-xs hover:shadow-md transition flex flex-col justify-between min-h-[116px]">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                <span className="text-xs font-medium">Total Learning Time</span>
                <svg className="w-4 h-4 text-[#16865A] dark:text-[#13C995]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div className="mt-3">
                <p className="text-2xl font-bold tracking-tight text-[#0F1E28] dark:text-white font-mono">
                  {formatStudyDuration(overallStats.totalStudyMinutes)}
                </p>
                <p className="text-xs text-[#4B6370] dark:text-slate-400 mt-1">
                  Logged across lessons &amp; practice
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ── 4. AI WORKSPACE (AI MENTOR & PROJECT HUB) ──────────────────── */}
        <section aria-label="AI Workspace" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold tracking-tight text-[#0F1E28] dark:text-white">
              AI Workspace
            </h2>
            <Link
              href="/subscription"
              className="text-xs font-medium text-[#16865A] dark:text-[#13C995] hover:underline"
            >
              Manage CG Points →
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* AI Mentor Card */}
            <div className="rounded-2xl bg-white/90 dark:bg-[#0F1B2E]/90 backdrop-blur-md border border-slate-200/80 dark:border-white/10 hover:border-[#16865A]/40 dark:hover:border-[#13C995]/40 p-6 shadow-xs transition flex flex-col justify-between gap-5">
              <div className="flex items-start gap-4">
                <div className="h-11 w-11 rounded-xl bg-gradient-to-br from-[#16865A]/15 to-[#0EA5E9]/15 dark:from-[#13C995]/20 dark:to-[#38BDF8]/20 border border-[#16865A]/20 dark:border-[#13C995]/30 flex items-center justify-center text-[#16865A] dark:text-[#13C995] shrink-0">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                  </svg>
                </div>
                <div className="space-y-1 min-w-0">
                  <h3 className="text-base font-semibold text-[#0F1E28] dark:text-white">
                    AI Mentor
                  </h3>
                  <p className="text-sm text-[#4B6370] dark:text-slate-400">
                    Learn, understand and solve problems with AI.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-white/10">
                <div className="text-xs text-[#4B6370] dark:text-slate-400">
                  {creditsLoading ? (
                    <span className="inline-block h-4 w-28 rounded bg-slate-200/70 dark:bg-white/10 animate-pulse" />
                  ) : creditBalance !== null ? (
                    <span className="inline-flex items-center gap-1.5">
                      <CGPointsIcon className="w-3.5 h-3.5" />
                      <span>
                        <strong className="font-semibold text-[#0F1E28] dark:text-white font-mono">
                          {creditBalance}
                        </strong>{" "}
                        CG Points available ({creditPlan.toUpperCase()})
                      </span>
                    </span>
                  ) : (
                    <span>Contextual tutoring ready</span>
                  )}
                </div>

                <Link
                  href={`/mentor?topic=${encodeURIComponent(continueState.lessonTitle)}&lesson=${encodeURIComponent(continueState.lessonId)}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F1E28] dark:bg-white text-white dark:text-[#08111E] hover:opacity-90 text-xs font-semibold transition"
                >
                  Open Mentor →
                </Link>
              </div>
            </div>

            {/* Project Hub Card */}
            <div className="rounded-2xl bg-white/90 dark:bg-[#0F1B2E]/90 backdrop-blur-md border border-slate-200/80 dark:border-white/10 hover:border-[#0EA5E9]/40 dark:hover:border-[#38BDF8]/40 p-6 shadow-xs transition flex flex-col justify-between gap-5">
              <div className="flex items-start gap-4">
                <div className="h-11 w-11 rounded-xl bg-gradient-to-br from-[#0EA5E9]/15 to-[#16865A]/15 dark:from-[#38BDF8]/20 dark:to-[#13C995]/20 border border-[#0EA5E9]/25 dark:border-[#38BDF8]/30 flex items-center justify-center text-[#0284C7] dark:text-[#38BDF8] shrink-0">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
                  </svg>
                </div>
                <div className="space-y-1 min-w-0 flex-1">
                  <h3 className="text-base font-semibold text-[#0F1E28] dark:text-white">
                    Project Hub
                  </h3>
                  <p className="text-sm text-[#4B6370] dark:text-slate-400">
                    Turn ideas into working software using an autonomous AI coding agent.
                  </p>
                  {recentProjects[0] && (
                    <p className="text-xs text-[#0284C7] dark:text-[#38BDF8] truncate pt-1">
                      Recent build:{" "}
                      <Link
                        href="/project-hub"
                        className="font-medium underline-offset-2 hover:underline"
                      >
                        {recentProjects[0].title}
                      </Link>
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-white/10">
                <div className="text-xs text-[#4B6370] dark:text-slate-400">
                  {creditsLoading ? (
                    <span className="inline-block h-4 w-28 rounded bg-slate-200/70 dark:bg-white/10 animate-pulse" />
                  ) : creditBalance !== null ? (
                    <span className="inline-flex items-center gap-1.5">
                      <CGPointsIcon className="w-3.5 h-3.5" />
                      <span>
                        <strong className="font-semibold text-[#0F1E28] dark:text-white font-mono">
                          {creditBalance}
                        </strong>{" "}
                        CG Points available
                      </span>
                    </span>
                  ) : (
                    <span>Multi-file IDE &amp; sandbox</span>
                  )}
                </div>

                <Link
                  href="/project-hub"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#16865A] hover:bg-[#0B7650] dark:bg-[#13C995] dark:hover:bg-[#10B981] text-white dark:text-[#08111E] text-xs font-semibold transition"
                >
                  Open Project Hub →
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* ── 5. TECHNICAL SKILL DEVELOPMENT ─────────────────────────────── */}
        <section
          aria-label="Technical Skill Development"
          className="rounded-2xl bg-white/90 dark:bg-[#0F1B2E]/90 backdrop-blur-md border border-slate-200/80 dark:border-white/10 p-6 shadow-xs space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold tracking-tight text-[#0F1E28] dark:text-white">
                Technical Skill Development
              </h2>
              <p className="text-xs text-[#4B6370] dark:text-slate-400 mt-0.5">
                {skillSummary.diagnosticSummary ||
                  "Calculated from verified lesson completions, track progress, and quiz scores."}
              </p>
            </div>
            <Link
              href="/assessment"
              className="text-xs font-semibold text-[#16865A] dark:text-[#13C995] hover:underline self-start sm:self-auto"
            >
              {diagnosticData ? "Retake Diagnostic →" : "Take Diagnostic →"}
            </Link>
          </div>

          {!skillSummary.hasSkillData || skillSummary.skills.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 dark:border-white/15 bg-slate-50/70 dark:bg-white/[0.02] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[#0F1E28] dark:text-white">
                  No verified skill data yet
                </p>
                <p className="text-xs text-[#4B6370] dark:text-slate-400 max-w-lg">
                  Complete your first curriculum lesson or run the diagnostic skill check to establish verified technical skill bars.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Link
                  href="/assessment"
                  className="px-3.5 py-2 rounded-xl bg-[#16865A] hover:bg-[#0B7650] dark:bg-[#13C995] dark:text-[#08111E] text-white text-xs font-semibold transition"
                >
                  Start Assessment
                </Link>
                <Link
                  href={continueState.route}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-white/5 text-xs font-semibold text-[#0F1E28] dark:text-slate-200 transition"
                >
                  Open Lesson
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
              {skillSummary.skills.map((skill) => (
                <div key={skill.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="font-semibold text-[#0F1E28] dark:text-slate-100 truncate">
                      {skill.label}
                    </span>
                    <span className="font-mono font-semibold text-[#16865A] dark:text-[#13C995] shrink-0">
                      {skill.proficiencyPercent}%
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#16865A] to-[#0EA5E9] dark:from-[#13C995] dark:to-[#38BDF8] transition-all duration-500"
                      style={{ width: `${skill.proficiencyPercent}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-[#4B6370] dark:text-slate-400">
                    {skill.sourceLabel}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* ── 6. WEEKLY ACTIVITY & MONTHLY LEARNING GOAL ─────────────────── */}
        <section
          aria-label="Weekly Activity and Monthly Goal"
          className="grid grid-cols-1 lg:grid-cols-12 gap-4"
        >
          {/* Weekly Activity (7 cols) */}
          <div className="lg:col-span-7 rounded-2xl bg-white/90 dark:bg-[#0F1B2E]/90 backdrop-blur-md border border-slate-200/80 dark:border-white/10 p-6 shadow-xs flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold tracking-tight text-[#0F1E28] dark:text-white">
                  Weekly Activity
                </h2>
                <p className="text-xs text-[#4B6370] dark:text-slate-400 mt-0.5">
                  Last 7 days · {formatStudyDuration(weeklyTotalMinutes)} logged
                </p>
              </div>
              <Link
                href="/progress"
                className="text-xs font-semibold text-[#16865A] dark:text-[#13C995] hover:underline"
              >
                Full analytics →
              </Link>
            </div>

            <div className="h-32 pt-3 flex items-end justify-between gap-2 sm:gap-3">
              {weeklyPoints.map((pt, idx) => {
                const isSelected = selectedDayIdx === idx;
                const heightPct =
                  pt.minutes > 0
                    ? Math.max(12, Math.round((pt.minutes / maxWeeklyMinutes) * 100))
                    : 6;

                return (
                  <button
                    key={pt.date}
                    type="button"
                    onClick={() => setSelectedDayIdx(idx)}
                    className="flex-1 flex flex-col items-center gap-2 group cursor-pointer"
                  >
                    <div className="w-full max-w-[32px] h-24 flex items-end">
                      <div
                        className={`w-full rounded-t-lg transition-all duration-300 ${
                          pt.minutes === 0
                            ? "bg-slate-200/70 dark:bg-white/10"
                            : pt.isToday || isSelected
                            ? "bg-gradient-to-t from-[#16865A] to-[#0EA5E9] dark:from-[#13C995] dark:to-[#38BDF8]"
                            : "bg-emerald-200 dark:bg-[#13C995]/40 group-hover:bg-[#16865A]/80"
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span
                      className={`text-[11px] font-medium ${
                        pt.isToday
                          ? "text-[#16865A] dark:text-[#13C995] font-bold"
                          : isSelected
                          ? "text-[#0F1E28] dark:text-white font-semibold"
                          : "text-slate-500 dark:text-slate-400"
                      }`}
                    >
                      {pt.isToday ? "Today" : pt.dayShort}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="rounded-xl bg-slate-50/90 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/10 px-3.5 py-2.5 flex items-center justify-between text-xs gap-3">
              <span className="font-semibold text-[#0F1E28] dark:text-slate-200 shrink-0">
                {selectedDay
                  ? `${selectedDay.dayShort} (${selectedDay.dateFormatted})`
                  : "Today"}
              </span>
              <span className="text-[#4B6370] dark:text-slate-400 truncate">
                {selectedDay && selectedDay.minutes > 0
                  ? `${formatStudyDuration(selectedDay.minutes)} · ${selectedDay.summary}`
                  : "No learning sessions logged"}
              </span>
            </div>
          </div>

          {/* Monthly Learning Goal & Milestones (5 cols) */}
          <div className="lg:col-span-5 rounded-2xl bg-white/90 dark:bg-[#0F1B2E]/90 backdrop-blur-md border border-slate-200/80 dark:border-white/10 p-6 shadow-xs flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold tracking-tight text-[#0F1E28] dark:text-white">
                  {currentMonthName} Goal
                </h2>
                <p className="text-xs text-[#4B6370] dark:text-slate-400 mt-0.5">
                  Monthly completion target
                </p>
              </div>
              <span className="font-mono text-xs font-semibold text-[#16865A] dark:text-[#13C995]">
                {formatStudyDuration(monthMinutes)}
              </span>
            </div>

            <div className="flex items-center gap-5 py-1">
              <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                  <circle
                    cx="50"
                    cy="50"
                    r="38"
                    stroke="currentColor"
                    className="text-slate-200 dark:text-white/10"
                    strokeWidth="8"
                    fill="transparent"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="38"
                    stroke="currentColor"
                    className="text-[#16865A] dark:text-[#13C995]"
                    strokeWidth="8"
                    fill="transparent"
                    strokeDasharray={2 * Math.PI * 38}
                    strokeDashoffset={
                      2 * Math.PI * 38 - (monthTargetPercent / 100) * (2 * Math.PI * 38)
                    }
                    strokeLinecap="round"
                  />
                </svg>
                <span className="absolute text-sm font-bold text-[#0F1E28] dark:text-white font-mono">
                  {monthTargetPercent}%
                </span>
              </div>

              <div className="flex-1 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[#4B6370] dark:text-slate-400">Lessons this month</span>
                  <span className="font-semibold font-mono text-[#0F1E28] dark:text-white">
                    {monthCompletedCount} / {monthTargetGoal}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#4B6370] dark:text-slate-400">Badges unlocked</span>
                  <span className="font-semibold font-mono text-[#0F1E28] dark:text-white">
                    {ownedBadgesCount} / {badges.length}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#16865A] dark:bg-[#13C995] transition-all duration-500"
                    style={{ width: `${monthTargetPercent}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowHistoryModal(true)}
                className="py-2 px-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-xs font-semibold text-[#0F1E28] dark:text-slate-200 transition cursor-pointer"
              >
                History ({completedLessonsList.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setBadgesFilter("all");
                  setShowBadgesModal(true);
                }}
                className="py-2 px-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-xs font-semibold text-[#0F1E28] dark:text-slate-200 transition cursor-pointer"
              >
                Badges ({ownedBadgesCount}/{badges.length})
              </button>
            </div>
          </div>
        </section>

        {/* ── 7. RECOMMENDED FOR YOU ─────────────────────────────────────── */}
        <section aria-label="Recommended for you" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold tracking-tight text-[#0F1E28] dark:text-white">
              Recommended for you
            </h2>
            <Link
              href="/discover-role"
              className="text-xs font-medium text-[#16865A] dark:text-[#13C995] hover:underline"
            >
              Role Explorer →
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {recommendations.map((rec) => (
              <Link
                key={rec.kind}
                href={rec.href}
                className="group rounded-2xl bg-white/90 dark:bg-[#0F1B2E]/90 backdrop-blur-md border border-slate-200/80 dark:border-white/10 hover:border-[#16865A]/40 dark:hover:border-[#13C995]/40 p-5 shadow-xs hover:shadow-md transition flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#16865A] dark:text-[#13C995]">
                    {rec.kind}
                  </span>
                  <h3 className="text-sm font-semibold text-[#0F1E28] dark:text-white group-hover:text-[#16865A] dark:group-hover:text-[#13C995] transition">
                    {rec.title}
                  </h3>
                  <p className="text-xs text-[#4B6370] dark:text-slate-400 leading-relaxed line-clamp-2">
                    {rec.subtitle}
                  </p>
                </div>
                <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-100 dark:border-white/10">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {rec.meta}
                  </span>
                  <span className="font-semibold text-[#0F1E28] dark:text-slate-200 group-hover:translate-x-0.5 transition-transform shrink-0">
                    {rec.actionLabel} →
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* ── 8. RECENT LEARNING ACTIVITY ────────────────────────────────── */}
        <section
          aria-label="Recent Learning Activity"
          className="rounded-2xl bg-white/90 dark:bg-[#0F1B2E]/90 backdrop-blur-md border border-slate-200/80 dark:border-white/10 p-6 shadow-xs space-y-4"
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold tracking-tight text-[#0F1E28] dark:text-white">
                Recent Learning Activity
              </h2>
              <p className="text-xs text-[#4B6370] dark:text-slate-400 mt-0.5">
                Completed lessons remain permanently open for revision.
              </p>
            </div>
            {recentCompleted.length > 0 && (
              <button
                type="button"
                onClick={() => setShowHistoryModal(true)}
                className="text-xs font-semibold text-[#16865A] dark:text-[#13C995] hover:underline cursor-pointer"
              >
                View all ({completedLessonsList.length}) →
              </button>
            )}
          </div>

          {recentCompleted.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 dark:border-white/15 bg-slate-50/70 dark:bg-white/[0.02] p-6 text-center space-y-2">
              <p className="text-sm font-semibold text-[#0F1E28] dark:text-white">
                No completed lessons yet
              </p>
              <p className="text-xs text-[#4B6370] dark:text-slate-400 max-w-md mx-auto">
                Start your first lesson from the card above — your completed modules, quiz scores, and study times will appear here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-white/10">
              {recentCompleted.map((rec) => (
                <div
                  key={rec.lessonId}
                  className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0F1E28] dark:text-white truncate">
                      {rec.lessonTitle}
                    </p>
                    <p
                      className="text-xs text-[#4B6370] dark:text-slate-400 mt-0.5"
                      suppressHydrationWarning
                    >
                      {rec.trackName} · {rec.durationMinutes}m · {rec.dateEndedFormatted}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-xs font-mono font-semibold text-[#0B7650] dark:text-[#13C995] bg-emerald-50 dark:bg-[#13C995]/15 px-2.5 py-1 rounded-lg">
                      {rec.quizPercentage}%
                    </span>
                    <Link
                      href={`/lessons/${rec.lessonId}`}
                      className="text-xs font-semibold text-[#0F1E28] dark:text-slate-200 hover:text-[#16865A] dark:hover:text-[#13C995] transition"
                    >
                      Revise →
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* ── COMPLETED LESSONS HISTORY MODAL ────────────────────────────── */}
        {showHistoryModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs">
            <div className="bg-white dark:bg-[#0F1B2E] border border-slate-200 dark:border-white/15 rounded-2xl max-w-xl w-full p-6 shadow-2xl text-[#0F1E28] dark:text-white">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-white/10 mb-4">
                <h3 className="text-base font-bold">
                  Completed Lessons &amp; Revision Memory
                </h3>
                <button
                  type="button"
                  onClick={() => setShowHistoryModal(false)}
                  className="text-slate-400 hover:text-slate-800 dark:hover:text-white text-sm p-1 cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                {completedLessonsList.length === 0 ? (
                  <p className="text-xs text-[#4B6370] dark:text-slate-400 text-center py-8">
                    No completed lessons yet. Explore the Learning Hub to begin!
                  </p>
                ) : (
                  completedLessonsList.map((rec) => (
                    <div
                      key={rec.lessonId}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[#0F1E28] dark:text-white truncate">
                          {rec.lessonTitle}
                        </p>
                        <p
                          className="text-[11px] text-[#4B6370] dark:text-slate-400 mt-0.5 truncate"
                          suppressHydrationWarning
                        >
                          {rec.trackName} · Completed {rec.dateEndedFormatted}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="px-2 py-0.5 rounded-md font-mono font-semibold bg-emerald-50 dark:bg-[#13C995]/15 text-[#0B7650] dark:text-[#13C995]">
                          {rec.quizPercentage}%
                        </span>
                        <Link
                          href={`/lessons/${rec.lessonId}`}
                          className="text-[#16865A] dark:text-[#13C995] hover:underline font-semibold"
                        >
                          Revise →
                        </Link>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* ── MILESTONES & BADGES MODAL ──────────────────────────────────── */}
        {showBadgesModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/50 backdrop-blur-xs">
            <div className="bg-white dark:bg-[#0F1B2E] border border-slate-200 dark:border-white/15 rounded-2xl max-w-3xl w-full p-5 sm:p-6 shadow-2xl text-[#0F1E28] dark:text-white max-h-[88vh] flex flex-col">
              <div className="flex items-start justify-between pb-4 border-b border-slate-100 dark:border-white/10 shrink-0">
                <div>
                  <h3 className="text-lg font-bold">Engineering Milestones &amp; Badges</h3>
                  <p className="text-xs text-[#4B6370] dark:text-slate-400 mt-0.5">
                    Unlocked directly from verified lessons, streaks, diagnostics, and Project Hub builds.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowBadgesModal(false)}
                  className="h-8 w-8 rounded-full bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 flex items-center justify-center text-sm font-bold cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <div className="flex items-center gap-2 py-3 shrink-0 overflow-x-auto">
                {(["all", "owned", "locked"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setBadgesFilter(tab)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer shrink-0 ${
                      badgesFilter === tab
                        ? "bg-[#16865A] dark:bg-[#13C995] text-white dark:text-[#08111E]"
                        : "bg-slate-100 dark:bg-white/5 text-[#4B6370] dark:text-slate-300"
                    }`}
                  >
                    {tab === "all"
                      ? `All (${badges.length})`
                      : tab === "owned"
                      ? `Unlocked (${ownedBadgesCount})`
                      : `Locked (${badges.length - ownedBadgesCount})`}
                  </button>
                ))}
              </div>

              <div className="overflow-y-auto pr-1 flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {badges
                  .filter((b) =>
                    badgesFilter === "owned"
                      ? b.isOwned
                      : badgesFilter === "locked"
                      ? !b.isOwned
                      : true
                  )
                  .map((badge) => (
                    <div
                      key={badge.id}
                      className={`rounded-xl p-4 border flex flex-col justify-between gap-3 ${
                        badge.isOwned
                          ? "bg-emerald-50/40 dark:bg-[#13C995]/10 border-emerald-200 dark:border-[#13C995]/30"
                          : "bg-slate-50/70 dark:bg-white/[0.03] border-slate-200/80 dark:border-white/10 opacity-85"
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-2xl">{badge.icon}</span>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-md ${
                              badge.isOwned
                                ? "bg-emerald-100 dark:bg-[#13C995]/20 text-[#0B7650] dark:text-[#13C995]"
                                : "bg-slate-200/70 dark:bg-white/10 text-slate-600 dark:text-slate-400"
                            }`}
                          >
                            {badge.isOwned ? "Unlocked" : "In Progress"}
                          </span>
                        </div>
                        <h4 className="font-semibold text-sm">{badge.title}</h4>
                        <p className="text-xs text-[#4B6370] dark:text-slate-400 mt-1">
                          {badge.description}
                        </p>
                      </div>

                      <div className="space-y-1.5 pt-2 border-t border-slate-200/60 dark:border-white/10">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-[#4B6370] dark:text-slate-400">
                            {badge.requirement}
                          </span>
                          <span className="font-mono font-semibold">{badge.progressPercent}%</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#16865A] dark:bg-[#13C995]"
                            style={{ width: `${badge.progressPercent}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}

        <UpgradeModal
          isOpen={upgradeOpen}
          onClose={() => setUpgradeOpen(false)}
          featureTitle="CampusGrow Pro"
        />
      </div>
    </AmbientBackground>
  );
}
