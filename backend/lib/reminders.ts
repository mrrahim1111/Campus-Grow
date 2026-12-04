// Study Reminder Scheduling, Timezone Evaluation, Quiet Hours, and Browser Notification Helpers

export type RepeatFrequency = "none" | "daily" | "weekdays" | "weekends" | "custom";

export interface StudyReminder {
  id: string;
  user_id?: string;
  title: string;
  subject: string;
  reminder_date: string; // YYYY-MM-DD
  reminder_time: string; // HH:MM (24h)
  repeat_frequency: RepeatFrequency;
  custom_days: number[]; // 0=Sun..6=Sat
  timezone: string;
  enabled: boolean;
  last_completed_at?: string | null;
  last_triggered_key?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface NotificationPreferences {
  browser_push_enabled: boolean;
  in_app_enabled: boolean;
  study_reminders_enabled: boolean;
  account_notifications_enabled: boolean;
  reminder_frequency: "minimal" | "normal" | "proactive";
  quiet_hours_start: string;
  quiet_hours_end: string;
  permission_state: "default" | "granted" | "denied" | "later";
}

export interface UserNotificationItem {
  id: string;
  reminder_id?: string | null;
  type: "study_reminder" | "session_upcoming" | "account" | "subscription" | "product_update";
  title: string;
  body: string;
  action_url?: string | null;
  read_at?: string | null;
  created_at: string;
}

export const REPEAT_LABELS: Record<RepeatFrequency, string> = {
  none: "Does not repeat",
  daily: "Daily",
  weekdays: "Weekdays (Mon–Fri)",
  weekends: "Weekends (Sat–Sun)",
  custom: "Custom days",
};

export const WEEKDAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export function getZonedParts(date: Date, timeZone: string) {
  try {
    const fmt = new Intl.DateTimeFormat("en-CA", {
      timeZone: timeZone || "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    const parts = fmt.formatToParts(date);
    const get = (t: string) => parts.find((p) => p.type === t)?.value || "";
    const weekdayMap: Record<string, number> = {
      Sun: 0,
      Mon: 1,
      Tue: 2,
      Wed: 3,
      Thu: 4,
      Fri: 5,
      Sat: 6,
    };
    const hr = get("hour") === "24" ? "00" : get("hour");
    return {
      dateStr: `${get("year")}-${get("month")}-${get("day")}`,
      timeStr: `${hr}:${get("minute")}`,
      weekday: weekdayMap[get("weekday")] ?? date.getDay(),
    };
  } catch {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    const hr = String(date.getHours()).padStart(2, "0");
    const mn = String(date.getMinutes()).padStart(2, "0");
    return {
      dateStr: `${y}-${m}-${d}`,
      timeStr: `${hr}:${mn}`,
      weekday: date.getDay(),
    };
  }
}

function matchesRepeatOnDay(reminder: StudyReminder, dateStr: string, weekday: number): boolean {
  if (reminder.repeat_frequency === "none") {
    return dateStr === reminder.reminder_date;
  }
  if (dateStr < reminder.reminder_date) return false;
  if (reminder.repeat_frequency === "daily") return true;
  if (reminder.repeat_frequency === "weekdays") return weekday >= 1 && weekday <= 5;
  if (reminder.repeat_frequency === "weekends") return weekday === 0 || weekday === 6;
  if (reminder.repeat_frequency === "custom") {
    return Array.isArray(reminder.custom_days) && reminder.custom_days.includes(weekday);
  }
  return false;
}

export function computeNextOccurrenceLabel(
  reminder: StudyReminder,
  now: Date = new Date()
): {
  isUpcoming: boolean;
  dateStr: string;
  timeStr: string;
  displayLabel: string;
  sortKey: string;
} | null {
  if (!reminder.enabled) return null;

  const current = getZonedParts(now, reminder.timezone || "UTC");

  for (let offsetDays = 0; offsetDays < 14; offsetDays++) {
    const candidate = new Date(now.getTime() + offsetDays * 24 * 60 * 60 * 1000);
    const parts = getZonedParts(candidate, reminder.timezone || "UTC");

    if (!matchesRepeatOnDay(reminder, parts.dateStr, parts.weekday)) continue;
    if (offsetDays === 0 && reminder.reminder_time < current.timeStr) continue;

    const dayLabel =
      offsetDays === 0 ? "Today" : offsetDays === 1 ? "Tomorrow" : WEEKDAY_NAMES[parts.weekday];
    return {
      isUpcoming: true,
      dateStr: parts.dateStr,
      timeStr: reminder.reminder_time,
      displayLabel: `${dayLabel} at ${formatTime12h(reminder.reminder_time)}`,
      sortKey: `${parts.dateStr}T${reminder.reminder_time}`,
    };
  }

  return null;
}

export function formatTime12h(time24: string): string {
  const [hStr, mStr] = (time24 || "09:00").split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return time24;
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

export function isWithinQuietHours(
  prefs: Pick<NotificationPreferences, "quiet_hours_start" | "quiet_hours_end">,
  now: Date = new Date(),
  timezone: string = "UTC"
): boolean {
  const { timeStr } = getZonedParts(now, timezone);
  const start = prefs.quiet_hours_start || "22:00";
  const end = prefs.quiet_hours_end || "07:00";
  if (start === end) return false;
  if (start < end) {
    return timeStr >= start && timeStr < end;
  }
  // Overnight quiet window (e.g., 22:00 to 07:00)
  return timeStr >= start || timeStr < end;
}

export function isBrowserNotificationSupported(): boolean {
  return typeof window !== "undefined" && "Notification" in window;
}

export async function registerRemindersServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
    return null;
  }
  try {
    return await navigator.serviceWorker.register("/sw-reminders.js", { scope: "/" });
  } catch {
    return null;
  }
}

export async function showStudyBrowserNotification(
  title: string,
  body: string,
  actionUrl: string = "/dashboard"
): Promise<boolean> {
  if (!isBrowserNotificationSupported()) return false;
  if (Notification.permission !== "granted") return false;

  try {
    const reg = await registerRemindersServiceWorker();
    if (reg && typeof reg.showNotification === "function") {
      await reg.showNotification(title, {
        body,
        icon: "/campusgrow-icon.png",
        badge: "/campusgrow-icon.png",
        data: { url: actionUrl },
      });
      return true;
    }

    new Notification(title, {
      body,
      icon: "/campusgrow-icon.png",
    });
    return true;
  } catch {
    return false;
  }
}
