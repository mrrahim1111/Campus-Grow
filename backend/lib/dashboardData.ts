// Real data aggregation and recommendation helpers for CampusGrow Student Dashboard
// Strictly computes metrics from actual student progress, assessment records, and curriculum maps.

import {
  ALL_CURRICULUM_TRACKS,
  CurriculumLesson,
  CurriculumTrack,
  getCurriculumForStudent,
} from "@/data/courseCurriculum";
import {
  DailyProgressLog,
  LastVisitedLesson,
  LessonProgressRecord,
} from "@/lib/progress";

export interface ContinueLearningState {
  mode: "continue" | "start";
  subject: string;
  moduleTitle: string;
  lessonId: string;
  lessonTitle: string;
  description: string;
  duration: string;
  route: string;
  trackCompletedCount: number;
  trackTotalCount: number;
  trackPercent: number;
  lastVisitedAt?: string;
}

export interface RealSkillMetric {
  id: string;
  label: string;
  trackTitle: string;
  proficiencyPercent: number;
  completedLessons: number;
  totalLessons: number;
  avgQuizAccuracy: number | null;
  sourceLabel: string;
}

export interface LearningRecommendationItem {
  kind: "Next Lesson" | "Topic Focus" | "Revision" | "Project & Career";
  title: string;
  subtitle: string;
  meta: string;
  href: string;
  actionLabel: string;
}

export interface WeeklyDayPoint {
  date: string;
  dayShort: string;
  dayName: string;
  dateFormatted: string;
  isToday: boolean;
  minutes: number;
  hours: number;
  lessonsCount: number;
  summary: string;
  goalMet: boolean;
}

function findTrackForLesson(lessonId: string): {
  track: CurriculumTrack;
  lesson: CurriculumLesson;
} | null {
  for (const track of ALL_CURRICULUM_TRACKS) {
    const lesson = track.lessons.find((l) => l.id === lessonId);
    if (lesson) return { track, lesson };
  }
  return null;
}

export function resolveContinueLearning(params: {
  branch?: string;
  year?: string;
  goal?: string;
  interests?: string[];
  completedRecords: LessonProgressRecord[];
  lastVisited: LastVisitedLesson | null;
}): ContinueLearningState {
  const { branch, year, goal, interests, completedRecords, lastVisited } = params;
  const completedSet = new Set(completedRecords.map((r) => r.lessonId));
  const curriculum = getCurriculumForStudent(branch, goal, interests, year);

  const buildStateFromLesson = (
    track: CurriculumTrack,
    lesson: CurriculumLesson,
    mode: "continue" | "start",
    visitedAt?: string
  ): ContinueLearningState => {
    const trackCompletedCount = track.lessons.filter((l) => completedSet.has(l.id)).length;
    const trackTotalCount = Math.max(1, track.lessons.length);
    const trackPercent = Math.round((trackCompletedCount / trackTotalCount) * 100);
    return {
      mode,
      subject: track.title,
      moduleTitle: lesson.category || track.yearLabel,
      lessonId: lesson.id,
      lessonTitle: lesson.title,
      description: lesson.description,
      duration: lesson.duration,
      route: lesson.route || `/lessons/${lesson.id}`,
      trackCompletedCount,
      trackTotalCount,
      trackPercent,
      lastVisitedAt: visitedAt,
    };
  };

  // 1. If student visited a lesson recently
  if (lastVisited) {
    const matched = findTrackForLesson(lastVisited.lessonId);
    if (matched) {
      if (!completedSet.has(matched.lesson.id)) {
        return buildStateFromLesson(
          matched.track,
          matched.lesson,
          "continue",
          lastVisited.visitedAt
        );
      }
      // Last visited lesson was completed -> pick next uncompleted lesson in same track
      const nextInTrack = matched.track.lessons.find((l) => !completedSet.has(l.id));
      if (nextInTrack) {
        return buildStateFromLesson(
          matched.track,
          nextInTrack,
          "continue",
          lastVisited.visitedAt
        );
      }
    } else {
      // Hub / standalone slug lesson visited outside fixed curriculum tracks
      const isDone = completedSet.has(lastVisited.lessonId);
      if (!isDone) {
        return {
          mode: "continue",
          subject: lastVisited.trackName || "Engineering Track",
          moduleTitle: lastVisited.category || "Active Lesson",
          lessonId: lastVisited.lessonId,
          lessonTitle: lastVisited.lessonTitle,
          description: "Resume where you left off in your Engineering Learning Hub lesson.",
          duration: "40 min interactive sprint",
          route: `/lessons/${lastVisited.lessonId}`,
          trackCompletedCount: completedRecords.length,
          trackTotalCount: Math.max(completedRecords.length + 1, curriculum.totalLessonCount),
          trackPercent: Math.min(
            99,
            Math.round(
              (completedRecords.length / Math.max(1, curriculum.totalLessonCount)) * 100
            )
          ),
          lastVisitedAt: lastVisited.visitedAt,
        };
      }
    }
  }

  // 2. If student has completed lessons, find next sequential uncompleted lesson
  if (completedRecords.length > 0) {
    for (const rec of completedRecords) {
      const matched = findTrackForLesson(rec.lessonId);
      if (matched) {
        const nextUncompleted = matched.track.lessons.find((l) => !completedSet.has(l.id));
        if (nextUncompleted) {
          return buildStateFromLesson(matched.track, nextUncompleted, "continue", rec.dateEnded);
        }
      }
    }

    // Check recommended tracks for any uncompleted lesson
    for (const track of curriculum.recommendedTracks) {
      const nextLesson = track.lessons.find((l) => !completedSet.has(l.id));
      if (nextLesson) {
        return buildStateFromLesson(track, nextLesson, "continue");
      }
    }
  }

  // 3. Brand new student / empty history -> Start Learning state
  const starterTrack = curriculum.recommendedTracks[0] || ALL_CURRICULUM_TRACKS[0];
  const starterLesson = starterTrack.lessons[0];
  return buildStateFromLesson(starterTrack, starterLesson, "start");
}

export function computeSkillDevelopment(params: {
  completedRecords: LessonProgressRecord[];
  startedLessonIds: Record<string, string>;
  diagnosticAssessment: {
    score?: number;
    total?: number;
    percentage?: number;
    tier?: string;
    weakAreas?: string[];
  } | null;
}): {
  hasSkillData: boolean;
  skills: RealSkillMetric[];
  diagnosticSummary: string | null;
} {
  const { completedRecords, startedLessonIds, diagnosticAssessment } = params;
  const completedById = new Map(completedRecords.map((r) => [r.lessonId, r]));

  const skills: RealSkillMetric[] = [];

  for (const track of ALL_CURRICULUM_TRACKS) {
    const completedInTrack = track.lessons
      .map((l) => completedById.get(l.id))
      .filter((r): r is LessonProgressRecord => Boolean(r));
    const startedInTrack = track.lessons.filter((l) => Boolean(startedLessonIds[l.id]));

    if (completedInTrack.length === 0 && startedInTrack.length === 0) {
      continue;
    }

    const totalLessons = track.lessons.length;
    const completionRatio = completedInTrack.length / Math.max(1, totalLessons);
    const quizRecords = completedInTrack.filter((r) => r.quizTotal > 0);
    const avgQuizAccuracy =
      quizRecords.length > 0
        ? Math.round(
            quizRecords.reduce((acc, cur) => acc + cur.quizPercentage, 0) / quizRecords.length
          )
        : null;

    // Derive honest proficiency: weighted mix of completion ratio & verified quiz accuracy
    const proficiencyPercent =
      completedInTrack.length > 0
        ? avgQuizAccuracy !== null
          ? Math.max(10, Math.min(100, Math.round(completionRatio * 65 + (avgQuizAccuracy / 100) * 35)))
          : Math.max(8, Math.round(completionRatio * 100))
        : Math.min(15, Math.round((startedInTrack.length / Math.max(1, totalLessons)) * 100));

    skills.push({
      id: track.id,
      label: track.title.replace(/^Year \d+:\s*/i, ""),
      trackTitle: track.yearLabel,
      proficiencyPercent,
      completedLessons: completedInTrack.length,
      totalLessons,
      avgQuizAccuracy,
      sourceLabel:
        completedInTrack.length > 0
          ? `${completedInTrack.length}/${totalLessons} lessons${avgQuizAccuracy !== null ? ` · ${avgQuizAccuracy}% quiz avg` : ""}`
          : `${startedInTrack.length} lesson started`,
    });
  }

  // Also group standalone Learning Hub completions that don't belong to ALL_CURRICULUM_TRACKS
  const curriculumIds = new Set(ALL_CURRICULUM_TRACKS.flatMap((t) => t.lessons.map((l) => l.id)));
  const standaloneCompleted = completedRecords.filter((r) => !curriculumIds.has(r.lessonId));
  if (standaloneCompleted.length > 0) {
    const byCategory = new Map<string, LessonProgressRecord[]>();
    for (const rec of standaloneCompleted) {
      const cat = rec.category || "Engineering Specialization";
      const list = byCategory.get(cat) || [];
      list.push(rec);
      byCategory.set(cat, list);
    }
    for (const [cat, recs] of byCategory.entries()) {
      const quizRecs = recs.filter((r) => r.quizTotal > 0);
      const avgQuiz =
        quizRecs.length > 0
          ? Math.round(quizRecs.reduce((a, b) => a + b.quizPercentage, 0) / quizRecs.length)
          : null;
      const pct = avgQuiz !== null ? avgQuiz : Math.min(100, recs.length * 25);
      skills.push({
        id: `hub-${cat.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
        label: cat,
        trackTitle: "Learning Hub",
        proficiencyPercent: pct,
        completedLessons: recs.length,
        totalLessons: recs.length,
        avgQuizAccuracy: avgQuiz,
        sourceLabel: `${recs.length} completed${avgQuiz !== null ? ` · ${avgQuiz}% quiz avg` : ""}`,
      });
    }
  }

  let diagnosticSummary: string | null = null;
  if (diagnosticAssessment) {
    const pct =
      typeof diagnosticAssessment.percentage === "number"
        ? diagnosticAssessment.percentage
        : diagnosticAssessment.score && diagnosticAssessment.total
        ? Math.round((diagnosticAssessment.score / diagnosticAssessment.total) * 100)
        : null;
    if (pct !== null) {
      diagnosticSummary = `Diagnostic Baseline: ${pct}%${diagnosticAssessment.tier ? ` (${diagnosticAssessment.tier})` : ""}`;
    }
  }

  return {
    hasSkillData: skills.length > 0 || diagnosticSummary !== null,
    skills: skills.slice(0, 5),
    diagnosticSummary,
  };
}

export function computeWeeklyActivity(dailyLogsNewestFirst: DailyProgressLog[]): WeeklyDayPoint[] {
  // Show chronological 7 days ending today
  const sevenDays = dailyLogsNewestFirst.slice(0, 7).reverse();
  return sevenDays.map((log) => {
    const minutes = log.studyTimeMinutes || 0;
    const hours = Number((minutes / 60).toFixed(1));
    const lessonsCount = log.lessonsCompleted?.length || 0;
    const latestTopic =
      lessonsCount > 0
        ? log.lessonsCompleted[lessonsCount - 1].lessonTitle
        : log.goalMet
        ? "Daily Study Check-In"
        : "No lessons logged";

    return {
      date: log.date,
      dayShort: log.dayShort,
      dayName: log.dayName,
      dateFormatted: log.dateFormatted,
      isToday: log.isToday,
      minutes,
      hours,
      lessonsCount,
      summary: latestTopic,
      goalMet: log.goalMet || lessonsCount > 0,
    };
  });
}

export function computeLearningRecommendations(params: {
  branch?: string;
  year?: string;
  goal?: string;
  interests?: string[];
  completedRecords: LessonProgressRecord[];
  activeLessonId: string;
}): LearningRecommendationItem[] {
  const { branch, year, goal, interests, completedRecords, activeLessonId } = params;
  const completedSet = new Set(completedRecords.map((r) => r.lessonId));
  const curriculum = getCurriculumForStudent(branch, goal, interests, year);

  const items: LearningRecommendationItem[] = [];

  // 1. Next uncompleted lesson (distinct from active Continue Learning lesson when possible)
  const uncompleted = curriculum.allLessons.filter(
    (l) => !completedSet.has(l.id) && l.id !== activeLessonId
  );
  const candidateNext = uncompleted[0] || curriculum.allLessons.find((l) => !completedSet.has(l.id));
  if (candidateNext) {
    items.push({
      kind: "Next Lesson",
      title: candidateNext.title,
      subtitle: candidateNext.description,
      meta: `${candidateNext.category} · ${candidateNext.duration}`,
      href: candidateNext.route || `/lessons/${candidateNext.id}`,
      actionLabel: "Start Lesson",
    });
  }

  // 2. Recommended curriculum topic / track for branch & year
  const recTrack =
    curriculum.recommendedTracks.find((t) =>
      t.lessons.some((l) => !completedSet.has(l.id) && l.id !== candidateNext?.id)
    ) || curriculum.recommendedTracks[0];
  if (recTrack) {
    const remaining = recTrack.lessons.filter((l) => !completedSet.has(l.id)).length;
    items.push({
      kind: "Topic Focus",
      title: recTrack.title,
      subtitle: recTrack.description,
      meta:
        remaining > 0
          ? `${remaining} uncompleted modules in track`
          : `${recTrack.yearLabel} · Track Ready`,
      href: "/learning-hub",
      actionLabel: "Open Learning Hub",
    });
  }

  // 3. Revision suggestion (ONLY from completed lessons if any exist, prioritizing lowest quiz %)
  if (completedRecords.length > 0) {
    const sortedForRevision = [...completedRecords].sort(
      (a, b) => a.quizPercentage - b.quizPercentage
    );
    const revisionTarget = sortedForRevision[0];
    items.push({
      kind: "Revision",
      title: `Revise: ${revisionTarget.lessonTitle}`,
      subtitle:
        revisionTarget.quizPercentage < 90
          ? `Previous quiz score was ${revisionTarget.quizPercentage}% — review notes and retry questions to lock mastery.`
          : `Completed with ${revisionTarget.quizPercentage}% accuracy — revisit for spaced repetition.`,
      meta: `${revisionTarget.category} · ${revisionTarget.quizPercentage}% last score`,
      href: `/lessons/${revisionTarget.lessonId}`,
      actionLabel: "Review Lesson",
    });
  } else {
    items.push({
      kind: "Revision",
      title: "Baseline Diagnostic Assessment",
      subtitle:
        "Complete a quick engineering diagnostic to calibrate skill bars and personalized track suggestions.",
      meta: "Assessment · Takes ~5 min",
      href: "/assessment",
      actionLabel: "Take Assessment",
    });
  }

  // 4. Practical Project & Career Alignment suggestion
  const activeSkillHint = candidateNext?.category || curriculum.yearLabelText;
  items.push({
    kind: "Project & Career",
    title: `Build a ${branch || "CSE"} Project in IDE Agent`,
    subtitle: `Apply ${activeSkillHint} in a multi-file Project Hub workspace, then match skills in Role Explorer.`,
    meta: "Project Hub + Role Explorer",
    href: `/project-hub?prompt=${encodeURIComponent(
      `Build a clean modular project demonstrating ${candidateNext?.title || "core algorithms"} with tests`
    )}`,
    actionLabel: "Build Project",
  });

  return items;
}
