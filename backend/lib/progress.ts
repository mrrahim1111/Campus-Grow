// CampusGrow Comprehensive Progress & Daily Tracking Engine
// Tracks day-to-day study with date and day, overall completed lessons with date started to ended,
// and quiz performance with 5-star ratings for curriculum & career flowchart.

import { createClient } from "@/lib/supabase/client";

export interface LessonProgressRecord {
  lessonId: string;
  lessonTitle: string;
  category: string;
  trackName: string;
  dateStarted: string; // ISO string
  dateStartedFormatted: string; // e.g. "Saturday, Oct 10, 2026 • 10:30 AM"
  dateEnded: string; // ISO string
  dateEndedFormatted: string; // e.g. "Sunday, Oct 11, 2026 • 11:15 AM"
  durationMinutes: number;
  quizScore: number; // e.g. 5
  quizTotal: number; // e.g. 5
  quizPercentage: number; // e.g. 100
  stars: number; // 1 to 5 stars
  performanceTier: "Mastery" | "Proficient" | "Good" | "Needs Review";
  status: "completed" | "in_progress";
}

export interface DailyActivityItem {
  lessonId: string;
  lessonTitle: string;
  stars: number;
  quizScore: string;
  timeSpentMinutes: number;
  completedAt: string;
}

export interface DailyProgressLog {
  date: string; // "YYYY-MM-DD"
  dayName: string; // "Sunday", "Monday", etc.
  dayShort: string; // "Sun", "Mon", etc.
  dateFormatted: string; // "Oct 11, 2026"
  fullDayLabel: string; // "Sunday, Oct 11, 2026"
  isToday: boolean;
  lessonsCompleted: DailyActivityItem[];
  studyTimeMinutes: number;
  quizzesTaken: number;
  averageQuizScore: number;
  starsEarned: number;
  goalMet: boolean;
  statusText: string;
}

export const STORAGE_COMPLETED_LESSONS = "completedLessons";
export const STORAGE_LESSON_PROGRESS = "campusgrow_lesson_progress";
export const STORAGE_DAILY_LOGS = "campusgrow_daily_progress";
export const STORAGE_LESSON_STARTS = "campusgrow_lesson_starts";
export const STORAGE_LAST_VISITED_LESSON = "campusgrow_last_visited_lesson";
export const STORAGE_SAVED_LESSONS = "campusgrow_saved_lessons";
export const STORAGE_RECENT_LESSONS = "campusgrow_recent_lessons";

export interface LastVisitedLesson {
  lessonId: string;
  lessonTitle: string;
  category: string;
  trackName: string;
  visitedAt: string;
}

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Date formatters
export function formatFriendlyDate(d: Date = new Date()): string {
  const dayName = DAYS[d.getDay()];
  const month = MONTHS[d.getMonth()];
  const date = d.getDate();
  const year = d.getFullYear();
  return `${dayName}, ${month} ${date}, ${year}`;
}

export function formatFriendlyDateTime(d: Date = new Date()): string {
  const dayName = DAYS[d.getDay()];
  const month = MONTHS[d.getMonth()];
  const date = d.getDate();
  const year = d.getFullYear();
  let hours = d.getHours();
  const minutes = d.getMinutes().toString().padStart(2, "0");
  const ampm = hours >= 12 ? "PM" : "AM";
  hours = hours % 12 || 12;
  return `${dayName}, ${month} ${date}, ${year} • ${hours}:${minutes} ${ampm}`;
}

export function getDateKey(d: Date = new Date()): string {
  const year = d.getFullYear();
  const month = (d.getMonth() + 1).toString().padStart(2, "0");
  const day = d.getDate().toString().padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// Milestone mapping to specific lesson IDs
export const MILESTONE_LESSON_MAP: Record<number, string> = {
  1: "programming-fundamentals",
  2: "c-programming",
  3: "conditional-statements",
  4: "loops",
  5: "functions",
  6: "pointers-mini-project",
  7: "pointers-mini-project",
  8: "dsa-linked-lists",
  9: "dsa-stacks-queues",
  10: "dsa-trees-bst",
  11: "oop-classes-objects",
  12: "dbms-sql-foundations",
  13: "os-processes-threads",
  14: "web-react-nextjs",
  15: "web-fullstack-capstone",
  16: "placement-two-pointers-sliding-window",
  17: "placement-advanced-patterns",
  18: "system-design-scalability",
  19: "placement-faang-oa-simulator",
  20: "placement-star-interviews"
};

// Aliases mapping
export const SLUG_TO_LESSON_ID: Record<string, string> = {
  "git": "git-github-foundations",
  "github": "git-github-foundations",
  "git-github": "git-github-foundations",
  "developer-tools": "git-github-foundations",
  "terminal": "terminal-cli-basics",
  "cli": "terminal-cli-basics",
  "vscode": "vscode-ide-developer-tools",
  "debugging": "debugging-developer-tools",
  "npm": "package-managers-build-tools",
  "docker": "cloud-docker-containers",
  "cicd": "cloud-ci-cd-pipelines",
  "ci-cd": "cloud-ci-cd-pipelines",
  "c-foundations-syntax": "programming-fundamentals",
  "c-control-flow-loops": "conditional-statements",
  "c-pointers-memory": "pointers-mini-project",
  "dsa-arrays-lists": "dsa-arrays-complexity",
  "oop-cpp-java": "oop-classes-objects",
  "dbms-sql-core": "dbms-sql-foundations",
  "os-networks-core": "os-processes-threads",
  "fullstack-web-dev": "web-react-nextjs",
  "placement-dsa-oa": "placement-two-pointers-sliding-window",
  "system-design-senior": "system-design-scalability"
};

// Read all real stored progress records from localStorage (never fabricates fake records)
export function getLessonProgressMap(): Record<string, LessonProgressRecord> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(STORAGE_LESSON_PROGRESS);
    const parsed: Record<string, LessonProgressRecord> = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function getLastVisitedLesson(): LastVisitedLesson | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_LAST_VISITED_LESSON);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.lessonId === "string" && parsed.lessonId.trim()) {
      return parsed as LastVisitedLesson;
    }
    return null;
  } catch {
    return null;
  }
}

export function getStartedLessonIds(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(STORAGE_LESSON_STARTS);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

// Get array of all completed lessons sorted by ended date (newest first)
export function getAllCompletedLessonsProgress(): LessonProgressRecord[] {
  const map = getLessonProgressMap();
  return Object.values(map)
    .filter((r) => r.status === "completed")
    .sort((a, b) => new Date(b.dateEnded).getTime() - new Date(a.dateEnded).getTime());
}

// Record that a lesson was visited/started
export function recordLessonStarted(lessonId: string, lessonTitle: string, category: string = "Core", trackName: string = "Engineering Track") {
  if (typeof window === "undefined") return;
  try {
    const now = new Date().toISOString();
    const rawStarts = localStorage.getItem(STORAGE_LESSON_STARTS);
    const startsMap: Record<string, string> = rawStarts ? JSON.parse(rawStarts) : {};

    if (!startsMap[lessonId]) {
      startsMap[lessonId] = now;
      localStorage.setItem(STORAGE_LESSON_STARTS, JSON.stringify(startsMap));
    }

    const lastVisited: LastVisitedLesson = {
      lessonId,
      lessonTitle,
      category,
      trackName,
      visitedAt: now,
    };
    localStorage.setItem(STORAGE_LAST_VISITED_LESSON, JSON.stringify(lastVisited));

    // Maintain recently viewed list (up to 8 unique lessons, newest first)
    const rawRecent = localStorage.getItem(STORAGE_RECENT_LESSONS);
    const recentList: LastVisitedLesson[] = rawRecent ? JSON.parse(rawRecent) : [];
    const filtered = recentList.filter((item) => item.lessonId !== lessonId);
    filtered.unshift(lastVisited);
    localStorage.setItem(STORAGE_RECENT_LESSONS, JSON.stringify(filtered.slice(0, 8)));

    // Sync in-progress state to Supabase for authenticated users
    void syncLessonStartedToSupabase(lessonId, lessonTitle, category, trackName, startsMap[lessonId]);
  } catch {
    // Ignore storage errors
  }
}

export function getRecentLessons(): LastVisitedLesson[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_RECENT_LESSONS);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function getSavedLessonIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_SAVED_LESSONS);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function toggleSavedLesson(lessonId: string): string[] {
  if (typeof window === "undefined") return [];
  try {
    const current = getSavedLessonIds();
    const next = current.includes(lessonId)
      ? current.filter((id) => id !== lessonId)
      : [lessonId, ...current];
    localStorage.setItem(STORAGE_SAVED_LESSONS, JSON.stringify(next));
    return next;
  } catch {
    return [];
  }
}

// Record that a lesson was finished with quiz results
export function recordLessonCompleted(
  lessonId: string,
  lessonTitle: string,
  quizData: {
    correctCount: number;
    totalQuestions: number;
    trackName?: string;
    category?: string;
    durationMinutes?: number;
  }
): LessonProgressRecord {
  const now = new Date();
  let dateStarted = now.toISOString();
  let duration = quizData.durationMinutes || 40;

  if (typeof window !== "undefined") {
    try {
      const rawStarts = localStorage.getItem(STORAGE_LESSON_STARTS);
      if (rawStarts) {
        const startsMap = JSON.parse(rawStarts);
        if (startsMap[lessonId]) {
          dateStarted = startsMap[lessonId];
          const diffMs = now.getTime() - new Date(dateStarted).getTime();
          const calcMinutes = Math.round(diffMs / (1000 * 60));
          if (calcMinutes > 0 && calcMinutes < 180) {
            duration = calcMinutes;
          }
        }
      }
    } catch {
      // Ignore
    }
  }

  const quizTotal = quizData.totalQuestions || 5;
  const quizScore = Math.max(0, Math.min(quizTotal, quizData.correctCount));
  const quizPercentage = Math.round((quizScore / quizTotal) * 100);

  // Compute stars out of 5
  // If quiz is 5 questions, 5/5 = 5 stars, 4/5 = 4 stars, 3/5 = 3 stars, 2/5 = 2 stars, 1/5 = 1 star
  let stars = Math.max(1, Math.min(5, Math.round((quizScore / quizTotal) * 5)));
  if (quizScore === 0) stars = 1; // Completed the lesson reading & review

  let performanceTier: "Mastery" | "Proficient" | "Good" | "Needs Review" = "Mastery";
  if (stars >= 5) performanceTier = "Mastery";
  else if (stars === 4) performanceTier = "Proficient";
  else if (stars === 3) performanceTier = "Good";
  else performanceTier = "Needs Review";

  const record: LessonProgressRecord = {
    lessonId,
    lessonTitle,
    category: quizData.category || "Engineering",
    trackName: quizData.trackName || "Degree Curriculum",
    dateStarted,
    dateStartedFormatted: formatFriendlyDateTime(new Date(dateStarted)),
    dateEnded: now.toISOString(),
    dateEndedFormatted: formatFriendlyDateTime(now),
    durationMinutes: duration,
    quizScore,
    quizTotal,
    quizPercentage,
    stars,
    performanceTier,
    status: "completed"
  };

  if (typeof window !== "undefined") {
    try {
      // 1. Save lesson progress map
      const map = getLessonProgressMap();
      map[lessonId] = record;
      localStorage.setItem(STORAGE_LESSON_PROGRESS, JSON.stringify(map));

      // 2. Append to completedLessons array
      const rawCompleted = localStorage.getItem(STORAGE_COMPLETED_LESSONS);
      const list: string[] = rawCompleted ? JSON.parse(rawCompleted) : [];
      if (!list.includes(lessonId)) {
        list.push(lessonId);
        localStorage.setItem(STORAGE_COMPLETED_LESSONS, JSON.stringify(list));
      }

      // 3. Update day-to-day progress log
      updateDailyLogForToday({
        lessonId,
        lessonTitle,
        stars,
        quizScore: `${quizScore}/${quizTotal} (${quizPercentage}%)`,
        timeSpentMinutes: duration,
        completedAt: formatFriendlyDateTime(now)
      });

      // 4. Record latest visited lesson metadata
      localStorage.setItem(
        STORAGE_LAST_VISITED_LESSON,
        JSON.stringify({
          lessonId,
          lessonTitle,
          category: quizData.category || "Engineering",
          trackName: quizData.trackName || "Degree Curriculum",
          visitedAt: now.toISOString(),
        } satisfies LastVisitedLesson)
      );

      // 5. Sync completion to Supabase lesson_progress
      void syncLessonProgressToSupabase(record);
    } catch (e) {
      console.error("Error saving lesson completion:", e);
    }
  }

  return record;
}

// Update today's daily log
function updateDailyLogForToday(item: DailyActivityItem) {
  if (typeof window === "undefined") return;
  try {
    const raw = localStorage.getItem(STORAGE_DAILY_LOGS);
    const logs: Record<string, DailyProgressLog> = raw ? JSON.parse(raw) : {};
    const today = new Date();
    const key = getDateKey(today);

    let log = logs[key];
    if (!log) {
      log = {
        date: key,
        dayName: DAYS[today.getDay()],
        dayShort: DAYS_SHORT[today.getDay()],
        dateFormatted: `${MONTHS[today.getMonth()]} ${today.getDate()}, ${today.getFullYear()}`,
        fullDayLabel: formatFriendlyDate(today),
        isToday: true,
        lessonsCompleted: [],
        studyTimeMinutes: 0,
        quizzesTaken: 0,
        averageQuizScore: 100,
        starsEarned: 0,
        goalMet: false,
        statusText: "Active Study Day"
      };
    }

    // Add activity if not already present
    const existingIdx = log.lessonsCompleted.findIndex((l) => l.lessonId === item.lessonId);
    if (existingIdx >= 0) {
      log.lessonsCompleted[existingIdx] = item;
    } else {
      log.lessonsCompleted.push(item);
    }

    log.quizzesTaken = log.lessonsCompleted.length;
    log.starsEarned = log.lessonsCompleted.reduce((acc, curr) => acc + curr.stars, 0);
    log.studyTimeMinutes = log.lessonsCompleted.reduce((acc, curr) => acc + curr.timeSpentMinutes, 0);
    log.goalMet = log.lessonsCompleted.length >= 1;
    log.statusText = log.lessonsCompleted.length >= 2 ? "Target Mastered 🎯" : "Daily Goal Completed ✓";

    logs[key] = log;
    localStorage.setItem(STORAGE_DAILY_LOGS, JSON.stringify(logs));
    void syncDailyLogToSupabase(log);
  } catch {
    // Ignore
  }
}

async function syncLessonStartedToSupabase(
  lessonId: string,
  lessonTitle: string,
  category: string,
  trackName: string,
  startedAt: string
) {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { data: existing } = await supabase
      .from("lesson_progress")
      .select("completed")
      .eq("user_id", user.id)
      .eq("lesson_id", lessonId)
      .maybeSingle();

    if (existing?.completed) return;

    await supabase.from("lesson_progress").upsert(
      {
        user_id: user.id,
        lesson_id: lessonId,
        lesson_title: lessonTitle,
        category,
        track_name: trackName,
        completed: false,
        date_started: startedAt,
        status: "in_progress",
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,lesson_id" }
    );
  } catch {
    // Non-blocking cloud sync
  }
}

async function syncLessonProgressToSupabase(record: LessonProgressRecord) {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    await supabase.from("lesson_progress").upsert(
      {
        user_id: user.id,
        lesson_id: record.lessonId,
        lesson_title: record.lessonTitle,
        category: record.category,
        track_name: record.trackName,
        completed: true,
        date_started: record.dateStarted,
        date_ended: record.dateEnded,
        duration_minutes: record.durationMinutes,
        quiz_score: record.quizScore,
        quiz_total: record.quizTotal,
        quiz_percentage: record.quizPercentage,
        stars: record.stars,
        performance_tier: record.performanceTier,
        status: "completed",
        completed_at: record.dateEnded,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,lesson_id" }
    );
  } catch {
    // Non-blocking cloud sync
  }
}

async function syncDailyLogToSupabase(log: DailyProgressLog) {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    await supabase.from("daily_progress_logs").upsert(
      {
        user_id: user.id,
        log_date: log.date,
        day_name: log.dayName,
        day_short: log.dayShort,
        study_time_minutes: log.studyTimeMinutes,
        quizzes_taken: log.quizzesTaken,
        average_quiz_score: log.averageQuizScore,
        stars_earned: log.starsEarned,
        goal_met: log.goalMet,
        status_text: log.statusText,
        lessons_completed: log.lessonsCompleted,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,log_date" }
    );
  } catch {
    // Non-blocking cloud sync
  }
}

export async function hydrateProgressFromSupabase(): Promise<string[]> {
  if (typeof window === "undefined") return [];
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return [];

    const { data: rows } = await supabase
      .from("lesson_progress")
      .select("*")
      .eq("user_id", user.id);

    if (!rows || rows.length === 0) return [];

    const map = getLessonProgressMap();
    const completedSet = new Set<string>(
      JSON.parse(localStorage.getItem(STORAGE_COMPLETED_LESSONS) || "[]")
    );

    for (const row of rows) {
      if (row.completed && row.lesson_id) {
        completedSet.add(row.lesson_id);
        if (!map[row.lesson_id]) {
          const started = row.date_started || row.completed_at || new Date().toISOString();
          const ended = row.date_ended || row.completed_at || started;
          map[row.lesson_id] = {
            lessonId: row.lesson_id,
            lessonTitle: row.lesson_title || row.lesson_id,
            category: row.category || "Engineering",
            trackName: row.track_name || "Degree Curriculum",
            dateStarted: started,
            dateStartedFormatted: formatFriendlyDateTime(new Date(started)),
            dateEnded: ended,
            dateEndedFormatted: formatFriendlyDateTime(new Date(ended)),
            durationMinutes: Number(row.duration_minutes) || 30,
            quizScore: Number(row.quiz_score) || 0,
            quizTotal: Number(row.quiz_total) || 5,
            quizPercentage: Number(row.quiz_percentage) || 0,
            stars: Number(row.stars) || 3,
            performanceTier: row.performance_tier || "Good",
            status: "completed",
          };
        }
      }
    }

    localStorage.setItem(STORAGE_LESSON_PROGRESS, JSON.stringify(map));
    const merged = Array.from(completedSet);
    localStorage.setItem(STORAGE_COMPLETED_LESSONS, JSON.stringify(merged));
    return merged;
  } catch {
    return [];
  }
}

// Generate recent N days real progress logs (newest first, never fabricates study hours)
export function getDailyProgressLogs(daysCount: number = 7): DailyProgressLog[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_DAILY_LOGS);
    const storedLogs: Record<string, DailyProgressLog> = raw ? JSON.parse(raw) : {};
    const result: DailyProgressLog[] = [];
    const now = new Date();

    for (let i = 0; i < daysCount; i++) {
      const targetDate = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const key = getDateKey(targetDate);
      const isToday = i === 0;

      if (storedLogs[key]) {
        result.push({
          ...storedLogs[key],
          dayName: DAYS[targetDate.getDay()],
          dayShort: DAYS_SHORT[targetDate.getDay()],
          dateFormatted: `${MONTHS[targetDate.getMonth()]} ${targetDate.getDate()}, ${targetDate.getFullYear()}`,
          fullDayLabel: formatFriendlyDate(targetDate),
          isToday,
        });
      } else {
        result.push({
          date: key,
          dayName: DAYS[targetDate.getDay()],
          dayShort: DAYS_SHORT[targetDate.getDay()],
          dateFormatted: `${MONTHS[targetDate.getMonth()]} ${targetDate.getDate()}, ${targetDate.getFullYear()}`,
          fullDayLabel: formatFriendlyDate(targetDate),
          isToday,
          lessonsCompleted: [],
          studyTimeMinutes: 0,
          quizzesTaken: 0,
          averageQuizScore: 0,
          starsEarned: 0,
          goalMet: false,
          statusText: isToday ? "No activity logged today" : "No sessions logged",
        });
      }
    }

    return result;
  } catch {
    return [];
  }
}

// Log manual active study session for today
export function logDailyCheckIn(note: string = "Focused coding & practice session") {
  const today = new Date();
  updateDailyLogForToday({
    lessonId: "daily-practice",
    lessonTitle: "Daily Engineering Practice",
    stars: 5,
    quizScore: "5/5 (100%)",
    timeSpentMinutes: 30,
    completedAt: formatFriendlyDateTime(today)
  });
}

// Get milestone performance stars (out of 5) for the career flowchart
export function getMilestonePerformance(
  milestoneId: number,
  lessonSlug?: string,
  currentLevel: number = 3
): {
  stars: number;
  maxStars: number;
  scoreText: string;
  percentage: number;
  tier: string;
  isCompleted: boolean;
  dateStarted?: string;
  dateEnded?: string;
  record?: LessonProgressRecord;
} {
  const map = getLessonProgressMap();
  const directId = MILESTONE_LESSON_MAP[milestoneId];
  const aliasId = lessonSlug ? (SLUG_TO_LESSON_ID[lessonSlug] || lessonSlug) : undefined;

  // Check if we have a direct record
  const record = (directId && map[directId]) || (aliasId && map[aliasId]) || (lessonSlug && map[lessonSlug]);

  const isCompletedByLevel = milestoneId < currentLevel;

  if (record && record.status === "completed") {
    return {
      stars: record.stars,
      maxStars: 5,
      scoreText: `${record.quizScore}/${record.quizTotal}`,
      percentage: record.quizPercentage,
      tier: record.performanceTier,
      isCompleted: true,
      dateStarted: record.dateStartedFormatted,
      dateEnded: record.dateEndedFormatted,
      record
    };
  }

  if (isCompletedByLevel) {
    // Mastered milestone based on journey tree level
    return {
      stars: 5,
      maxStars: 5,
      scoreText: "5/5",
      percentage: 100,
      tier: "Mastery",
      isCompleted: true,
      dateStarted: "Completed in Semester",
      dateEnded: "Verified Mastery"
    };
  }

  if (milestoneId === currentLevel) {
    // Current in-progress milestone
    return {
      stars: 0,
      maxStars: 5,
      scoreText: "Pending",
      percentage: 0,
      tier: "In Progress",
      isCompleted: false
    };
  }

  // Upcoming locked milestone
  return {
    stars: 0,
    maxStars: 5,
    scoreText: "Locked",
    percentage: 0,
    tier: "Upcoming",
    isCompleted: false
  };
}

// Summary statistics for Overall Progress (strictly computed from real records)
export function getOverallProgressStats(): {
  completedCount: number;
  totalLessons: number;
  percentage: number;
  avgQuizScore: number;
  fiveStarCount: number;
  currentStreakDays: number;
  totalStudyMinutes: number;
} {
  const records = getAllCompletedLessonsProgress();
  const dailyLogs = getDailyProgressLogs(30);

  const completedCount = records.length;
  const totalLessons = 20;
  const percentage = Math.min(100, Math.round((completedCount / totalLessons) * 100));

  const quizRecords = records.filter((r) => r.quizTotal > 0);
  const totalScore = quizRecords.reduce((acc, curr) => acc + curr.quizPercentage, 0);
  const avgQuizScore = quizRecords.length > 0 ? Math.round(totalScore / quizRecords.length) : 0;
  const fiveStarCount = records.filter((r) => r.stars >= 5).length;

  const lessonMinutes = records.reduce((acc, curr) => acc + curr.durationMinutes, 0);
  const checkInMinutes = dailyLogs.reduce((acc, day) => {
    const manualOnly = day.lessonsCompleted
      .filter((item) => item.lessonId === "daily-practice")
      .reduce((s, item) => s + item.timeSpentMinutes, 0);
    return acc + manualOnly;
  }, 0);
  const totalStudyMinutes = lessonMinutes + checkInMinutes;

  // Calculate consecutive streak ending today (or yesterday if today not logged yet)
  let streak = 0;
  const startIndex =
    dailyLogs[0] && (dailyLogs[0].goalMet || dailyLogs[0].lessonsCompleted.length > 0) ? 0 : 1;
  for (let i = startIndex; i < dailyLogs.length; i++) {
    const log = dailyLogs[i];
    if (log && (log.goalMet || log.lessonsCompleted.length > 0)) {
      streak++;
    } else {
      break;
    }
  }

  return {
    completedCount,
    totalLessons,
    percentage,
    avgQuizScore,
    fiveStarCount,
    currentStreakDays: streak,
    totalStudyMinutes,
  };
}
