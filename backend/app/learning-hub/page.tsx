"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import AmbientBackground from "@/components/AmbientBackground";
import { useSupabaseUser } from "@/hooks/useSupabaseUser";
import {
  LEARNING_STAGES,
  getRecommendedNextLesson,
  type StageCourse,
} from "@/data/learningStages";
import {
  STORAGE_COMPLETED_LESSONS,
  getLastVisitedLesson,
  getRecentLessons,
  getSavedLessonIds,
  hydrateProgressFromSupabase,
  toggleSavedLesson,
  type LastVisitedLesson,
} from "@/lib/progress";

export default function LearningHubPage() {
  const { profile, user } = useSupabaseUser();
  const [searchQuery, setSearchQuery] = useState("");
  const [completedSlugs, setCompletedSlugs] = useState<Set<string>>(new Set());
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [recentLessons, setRecentLessons] = useState<LastVisitedLesson[]>([]);
  const [lastVisited, setLastVisited] = useState<LastVisitedLesson | null>(null);
  const [expandedStageIds, setExpandedStageIds] = useState<Set<string>>(
    new Set(["stage-1-foundations", "stage-2-languages"])
  );
  const [expandedCourseIds, setExpandedCourseIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_COMPLETED_LESSONS) || "[]");
      if (Array.isArray(saved)) {
        setCompletedSlugs(new Set(saved));
      }
    } catch {
      // ignore storage errors
    }
    setSavedIds(getSavedLessonIds());
    setRecentLessons(getRecentLessons());
    setLastVisited(getLastVisitedLesson());

    void hydrateProgressFromSupabase().then((merged) => {
      if (merged.length > 0) {
        setCompletedSlugs(new Set(merged));
      }
    });
  }, []);

  const studentName =
    profile?.name ||
    (user?.user_metadata?.name as string | undefined) ||
    "Engineer";
  const studentYear = profile?.year || "1st Year";
  const studentBranch = profile?.branch || "Computer Science";

  const recommendation = useMemo(
    () =>
      getRecommendedNextLesson({
        completedSlugs,
        year: studentYear,
        branch: studentBranch,
      }),
    [completedSlugs, studentYear, studentBranch]
  );

  const filteredStages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return LEARNING_STAGES;

    return LEARNING_STAGES.map((stage) => {
      const stageMatch =
        stage.title.toLowerCase().includes(q) ||
        stage.description.toLowerCase().includes(q);
      const matchingCourses = stage.courses.filter(
        (course) =>
          stageMatch ||
          course.title.toLowerCase().includes(q) ||
          course.description.toLowerCase().includes(q) ||
          course.lessons.some((l) => l.title.toLowerCase().includes(q))
      );
      return { ...stage, courses: matchingCourses };
    }).filter((s) => s.courses.length > 0);
  }, [searchQuery]);

  const savedLessonsList = useMemo(() => {
    const all = LEARNING_STAGES.flatMap((s) =>
      s.courses.flatMap((c) => c.lessons)
    );
    return all.filter((l) => savedIds.includes(l.id));
  }, [savedIds]);

  function toggleStage(stageId: string) {
    setExpandedStageIds((prev) => {
      const next = new Set(prev);
      if (next.has(stageId)) next.delete(stageId);
      else next.add(stageId);
      return next;
    });
  }

  function toggleCourse(courseId: string) {
    setExpandedCourseIds((prev) => {
      const next = new Set(prev);
      if (next.has(courseId)) next.delete(courseId);
      else next.add(courseId);
      return next;
    });
  }

  function handleBookmark(lessonId: string) {
    setSavedIds(toggleSavedLesson(lessonId));
  }

  function getCourseStats(course: StageCourse) {
    const total = course.lessons.length;
    const done = course.lessons.filter(
      (l) =>
        completedSlugs.has(l.id) ||
        completedSlugs.has(l.route.replace("/lessons/", ""))
    ).length;
    const nextLesson =
      course.lessons.find(
        (l) =>
          !completedSlugs.has(l.id) &&
          !completedSlugs.has(l.route.replace("/lessons/", ""))
      ) || course.lessons[0];
    return { total, done, nextLesson };
  }

  const overallPercent =
    recommendation && recommendation.totalPublishedLessons > 0
      ? Math.round(
          (recommendation.completedCount / recommendation.totalPublishedLessons) *
            100
        )
      : 0;

  return (
    <AmbientBackground intensity="catalog">
      <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto w-full space-y-6">
        {/* 1. Personalized Welcome + Year + Overall Progress */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200/70 dark:border-slate-800">
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              {studentYear} • {studentBranch}
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--color-text-dark)] tracking-tight">
              Welcome back, {studentName} — Learning Hub
            </h1>
            <p className="text-sm text-[var(--color-text-secondary)] max-w-2xl">
              One structured 11-stage engineering journey from computing fundamentals to production systems and career readiness.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
            <Link
              href="/progress"
              className="text-xs font-bold px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[var(--color-text-dark)] hover:border-emerald-400 transition"
            >
              Learning History →
            </Link>
            <Link
              href="/explore"
              className="text-xs font-bold px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[var(--color-text-dark)] hover:border-emerald-400 transition"
            >
              Browse Domains
            </Link>
          </div>
        </div>

        {/* Overall Progress Bar */}
        {recommendation && (
          <div className="rounded-2xl glass-surface-elevated p-4 border border-white/80 dark:border-slate-800 shadow-sm space-y-2">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-[var(--color-text-dark)]">
                Overall Engineering Curriculum Progress
              </span>
              <span className="text-emerald-700 dark:text-emerald-400">
                {recommendation.completedCount} / {recommendation.totalPublishedLessons} published lessons ({overallPercent}%)
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#16865A] to-[#4ADE80] transition-all duration-500"
                style={{ width: `${overallPercent}%` }}
              />
            </div>
          </div>
        )}

        {/* 2. Continue Learning & Recommended Next Lesson */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Continue Learning */}
          <div className="rounded-3xl bg-gradient-to-br from-[#0B2533] via-[#103B3D] to-[#16865A] p-6 text-white shadow-lg flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <span className="inline-block px-2.5 py-1 rounded-full bg-white/15 text-emerald-200 text-[10px] font-extrabold uppercase tracking-wider">
                Continue Learning
              </span>
              {lastVisited ? (
                <>
                  <p className="text-xs text-emerald-100/85 font-semibold">
                    {lastVisited.trackName}
                  </p>
                  <h2 className="text-xl font-extrabold leading-snug">
                    {lastVisited.lessonTitle}
                  </h2>
                </>
              ) : recommendation ? (
                <>
                  <p className="text-xs text-emerald-100/85 font-semibold">
                    {recommendation.courseTitle}
                  </p>
                  <h2 className="text-xl font-extrabold leading-snug">
                    {recommendation.lesson.title}
                  </h2>
                </>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href={
                  lastVisited
                    ? `/lessons/${lastVisited.lessonId}`
                    : recommendation?.lesson.route || "/lessons/programming-fundamentals"
                }
                className="px-5 py-2.5 rounded-xl bg-white text-[#0B2533] font-extrabold text-xs hover:bg-emerald-50 transition"
              >
                {lastVisited ? "Resume Lesson →" : "Start First Lesson →"}
              </Link>
              <Link
                href="/terminal"
                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition"
              >
                Open Code Lab
              </Link>
            </div>
          </div>

          {/* Recommended Next Lesson */}
          {recommendation && (
            <div className="rounded-3xl glass-surface-elevated p-6 border border-white/80 dark:border-slate-800 shadow-md flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-[10px] font-extrabold uppercase tracking-wider">
                    Recommended Next
                  </span>
                  <span className="text-[11px] font-semibold text-[var(--color-text-secondary)]">
                    ⏱️ {recommendation.lesson.duration}
                  </span>
                </div>
                <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                  {recommendation.stageTitle}
                </p>
                <h2 className="text-lg font-extrabold text-[var(--color-text-dark)]">
                  {recommendation.lesson.title}
                </h2>
                <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
                  {recommendation.reason}
                </p>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-200/60 dark:border-slate-800">
                <span className="text-[11px] font-semibold text-[var(--color-text-secondary)]">
                  Course: {recommendation.courseTitle}
                </span>
                <Link
                  href={recommendation.lesson.route}
                  className="px-4 py-2 rounded-xl btn-emerald-gradient text-white text-xs font-bold"
                >
                  Open Lesson →
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* 3. Recently Viewed & Saved Lessons */}
        {(recentLessons.length > 0 || savedLessonsList.length > 0) && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {recentLessons.length > 0 && (
              <div className="rounded-2xl glass-surface-elevated p-4 border border-white/80 dark:border-slate-800 space-y-2.5">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--color-text-secondary)]">
                  Recently Viewed
                </h3>
                <div className="space-y-1.5">
                  {recentLessons.slice(0, 3).map((item) => (
                    <Link
                      key={item.lessonId}
                      href={`/lessons/${item.lessonId}`}
                      className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 hover:border-emerald-400 transition text-xs"
                    >
                      <span className="font-bold text-[var(--color-text-dark)] truncate pr-2">
                        {item.lessonTitle}
                      </span>
                      <span className="text-emerald-700 dark:text-emerald-400 font-bold shrink-0">
                        Open →
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {savedLessonsList.length > 0 && (
              <div className="rounded-2xl glass-surface-elevated p-4 border border-white/80 dark:border-slate-800 space-y-2.5">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--color-text-secondary)]">
                  Saved Lessons ({savedLessonsList.length})
                </h3>
                <div className="space-y-1.5">
                  {savedLessonsList.slice(0, 3).map((lesson) => (
                    <div
                      key={lesson.id}
                      className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 text-xs"
                    >
                      <Link
                        href={lesson.route}
                        className="font-bold text-[var(--color-text-dark)] hover:text-emerald-700 truncate pr-2"
                      >
                        {lesson.title}
                      </Link>
                      <button
                        onClick={() => handleBookmark(lesson.id)}
                        className="text-[11px] font-semibold text-slate-500 hover:text-rose-600 cursor-pointer shrink-0"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 4. Search All Stages & Courses */}
        <div className="rounded-2xl glass-surface-elevated p-3.5 border border-white/80 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <input
              type="text"
              placeholder="Search all 11 stages, courses, or lessons (e.g. Pointers, DSA, Docker, RAG, SQL)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs sm:text-sm rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[var(--color-text-dark)] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <span className="absolute left-3 top-2.5 text-slate-400">🔍</span>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <button
              onClick={() =>
                setExpandedStageIds(new Set(LEARNING_STAGES.map((s) => s.id)))
              }
              className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-bold text-[var(--color-text-secondary)] hover:text-emerald-700 cursor-pointer"
            >
              Expand All
            </button>
            <button
              onClick={() => setExpandedStageIds(new Set())}
              className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-bold text-[var(--color-text-secondary)] hover:text-emerald-700 cursor-pointer"
            >
              Collapse All
            </button>
          </div>
        </div>

        {/* 5. Collapsible Learning Stages (Stages 1–11) */}
        <div className="space-y-4">
          {filteredStages.length === 0 ? (
            <div className="rounded-2xl glass-surface-elevated p-10 text-center text-sm text-[var(--color-text-secondary)]">
              No stages, courses, or lessons matched &ldquo;{searchQuery}&rdquo;.
            </div>
          ) : (
            filteredStages.map((stage) => {
              const isOpen =
                searchQuery.trim().length > 0 || expandedStageIds.has(stage.id);
              const stageLessons = stage.courses.flatMap((c) => c.lessons);
              const stageDone = stageLessons.filter(
                (l) =>
                  completedSlugs.has(l.id) ||
                  completedSlugs.has(l.route.replace("/lessons/", ""))
              ).length;
              const stagePercent =
                stageLessons.length > 0
                  ? Math.round((stageDone / stageLessons.length) * 100)
                  : 0;
              const nextCourse =
                stage.courses.find((c) => {
                  if (c.status !== "published") return false;
                  const stats = getCourseStats(c);
                  return stats.done < stats.total;
                }) || stage.courses[0];

              return (
                <section
                  key={stage.id}
                  className="rounded-3xl glass-surface-elevated border border-white/80 dark:border-slate-800 shadow-sm overflow-hidden"
                >
                  {/* Stage Header */}
                  <button
                    type="button"
                    onClick={() => toggleStage(stage.id)}
                    className="w-full p-5 sm:p-6 text-left flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-white/40 dark:hover:bg-slate-900/40 transition cursor-pointer"
                  >
                    <div className="space-y-1.5 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xl">{stage.icon}</span>
                        <h2 className="text-base sm:text-lg font-extrabold text-[var(--color-text-dark)]">
                          {stage.title}
                        </h2>
                      </div>
                      <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed max-w-3xl">
                        {stage.description}
                      </p>
                      {nextCourse && (
                        <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                          Next recommended course: {nextCourse.title}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-4 shrink-0">
                      <div className="text-right space-y-1 min-w-[130px]">
                        <div className="text-[11px] font-bold text-[var(--color-text-dark)]">
                          {stage.courses.length} courses · {stageDone}/
                          {stageLessons.length} lessons
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#16865A]"
                            style={{ width: `${stagePercent}%` }}
                          />
                        </div>
                      </div>
                      <span className="text-sm font-bold text-[var(--color-text-secondary)]">
                        {isOpen ? "▲" : "▼"}
                      </span>
                    </div>
                  </button>

                  {/* Structured Course List */}
                  {isOpen && (
                    <div className="px-5 sm:px-6 pb-6 pt-2 border-t border-slate-200/60 dark:border-slate-800 space-y-3">
                      {stage.courses.map((course) => {
                        const stats = getCourseStats(course);
                        const isCourseOpen =
                          searchQuery.trim().length > 0 ||
                          expandedCourseIds.has(course.id);

                        return (
                          <div
                            key={course.id}
                            className="rounded-2xl bg-white/90 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 p-4 space-y-3"
                          >
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                              <div className="space-y-1 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <h3 className="text-sm font-extrabold text-[var(--color-text-dark)]">
                                    {course.title}
                                  </h3>
                                  {course.status === "coming_soon" ? (
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                                      Coming Soon
                                    </span>
                                  ) : (
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                                      {stats.done}/{stats.total} completed
                                    </span>
                                  )}
                                  <span className="text-[10px] text-slate-500 font-medium">
                                    v{course.version} · Reviewed {course.lastReviewed}
                                  </span>
                                </div>

                                <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
                                  {course.description}
                                </p>

                                {course.prerequisites.length > 0 && (
                                  <p className="text-[11px] text-slate-500 font-medium">
                                    Prerequisites:{" "}
                                    <span className="text-[var(--color-text-dark)] font-semibold">
                                      {course.prerequisites.join(", ")}
                                    </span>
                                  </p>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-2 shrink-0">
                                {course.lessons.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => toggleCourse(course.id)}
                                    className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-[var(--color-text-secondary)] hover:text-emerald-700 cursor-pointer"
                                  >
                                    {isCourseOpen
                                      ? "Hide Lessons"
                                      : `${course.lessons.length} Lessons`}
                                  </button>
                                )}

                                {course.status === "published" && stats.nextLesson ? (
                                  <Link
                                    href={stats.nextLesson.route}
                                    className="px-3.5 py-1.5 rounded-xl btn-emerald-gradient text-white text-xs font-bold"
                                  >
                                    {stats.done > 0 ? "Continue →" : "Start →"}
                                  </Link>
                                ) : (
                                  <span className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 text-xs font-bold">
                                    In Authoring
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Expandable Chapter / Lesson Rows */}
                            {isCourseOpen && course.lessons.length > 0 && (
                              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                                {course.lessons.map((lesson, idx) => {
                                  const isDone =
                                    completedSlugs.has(lesson.id) ||
                                    completedSlugs.has(
                                      lesson.route.replace("/lessons/", "")
                                    );
                                  const isSaved = savedIds.includes(lesson.id);

                                  return (
                                    <div
                                      key={lesson.id}
                                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50/90 dark:bg-slate-950/60 border border-slate-200/60 dark:border-slate-800 text-xs"
                                    >
                                      <div className="flex items-center gap-2.5 min-w-0">
                                        <span
                                          className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-extrabold shrink-0 ${
                                            isDone
                                              ? "bg-emerald-600 text-white"
                                              : "bg-slate-200 dark:bg-slate-800 text-[var(--color-text-dark)]"
                                          }`}
                                        >
                                          {isDone ? "✓" : idx + 1}
                                        </span>
                                        <Link
                                          href={lesson.route}
                                          className="font-bold text-[var(--color-text-dark)] hover:text-emerald-700 truncate"
                                        >
                                          {lesson.title}
                                        </Link>
                                      </div>

                                      <div className="flex items-center gap-3 shrink-0 pl-8 sm:pl-0">
                                        <span className="text-[11px] text-slate-500">
                                          {lesson.duration}
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => handleBookmark(lesson.id)}
                                          className={`text-[11px] font-bold cursor-pointer ${
                                            isSaved
                                              ? "text-amber-600"
                                              : "text-slate-400 hover:text-slate-600"
                                          }`}
                                          title={
                                            isSaved
                                              ? "Remove bookmark"
                                              : "Save lesson"
                                          }
                                        >
                                          {isSaved ? "★ Saved" : "☆ Save"}
                                        </button>
                                        <Link
                                          href={lesson.route}
                                          className="font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
                                        >
                                          {isDone ? "Review →" : "Open →"}
                                        </Link>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })
          )}
        </div>
      </div>
    </AmbientBackground>
  );
}
