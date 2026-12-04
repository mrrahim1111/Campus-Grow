"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import AmbientBackground from "@/components/AmbientBackground";
import {
  StudyReminder,
  RepeatFrequency,
  REPEAT_LABELS,
  WEEKDAY_NAMES,
  computeNextOccurrenceLabel,
  formatTime12h,
  isBrowserNotificationSupported,
  registerRemindersServiceWorker,
} from "@/lib/reminders";

export default function RemindersPage() {
  const [reminders, setReminders] = useState<StudyReminder[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [reminderDate, setReminderDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [reminderTime, setReminderTime] = useState("19:00");
  const [repeatFrequency, setRepeatFrequency] = useState<RepeatFrequency>("daily");
  const [customDays, setCustomDays] = useState<number[]>([1, 3, 5]);
  const [timezone, setTimezone] = useState("UTC");

  const [permStatus, setPermStatus] = useState<string>("default");

  useEffect(() => {
    try {
      const detectedTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (detectedTz) setTimezone(detectedTz);
      if (isBrowserNotificationSupported()) {
        setPermStatus(Notification.permission);
      } else {
        setPermStatus("unsupported");
      }
    } catch {
      // ignore
    }
    loadReminders();
  }, []);

  const loadReminders = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/reminders", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setReminders(data.reminders || []);
      }
    } catch {
      setErrorMsg("Could not load reminders.");
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setTitle("");
    setSubject("");
    setReminderDate(new Date().toISOString().slice(0, 10));
    setReminderTime("19:00");
    setRepeatFrequency("daily");
    setCustomDays([1, 3, 5]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");
    if (title.trim().length < 2) {
      setErrorMsg("Please enter a reminder title.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...(editingId ? { id: editingId } : {}),
        title: title.trim(),
        subject: subject.trim(),
        reminder_date: reminderDate,
        reminder_time: reminderTime,
        repeat_frequency: repeatFrequency,
        custom_days: repeatFrequency === "custom" ? customDays : [],
        timezone,
      };
      const res = await fetch("/api/reminders", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to save reminder.");
        return;
      }
      setSuccessMsg(editingId ? "Reminder updated." : "Study reminder created.");
      resetForm();
      await loadReminders();
    } catch {
      setErrorMsg("Network error saving reminder.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleEnabled = async (rem: StudyReminder) => {
    await fetch("/api/reminders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: rem.id, enabled: !rem.enabled }),
    });
    await loadReminders();
  };

  const handleMarkDone = async (rem: StudyReminder) => {
    await fetch("/api/reminders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: rem.id, markCompleted: true }),
    });
    setSuccessMsg(`Marked "${rem.title}" completed for today.`);
    await loadReminders();
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/reminders?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await loadReminders();
  };

  const handleStartEdit = (rem: StudyReminder) => {
    setEditingId(rem.id);
    setTitle(rem.title);
    setSubject(rem.subject || "");
    setReminderDate(rem.reminder_date);
    setReminderTime(rem.reminder_time);
    setRepeatFrequency(rem.repeat_frequency);
    setCustomDays(rem.custom_days || []);
    setTimezone(rem.timezone || "UTC");
  };

  const handleEnableBrowserNotifications = async () => {
    if (!isBrowserNotificationSupported()) return;
    const result = await Notification.requestPermission();
    setPermStatus(result);
    if (result === "granted") {
      await registerRemindersServiceWorker();
    }
    await fetch("/api/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        permissionState: result === "granted" ? "granted" : "denied",
        browserPushEnabled: result === "granted",
      }),
    });
  };

  const toggleDay = (dayIdx: number) => {
    setCustomDays((prev) =>
      prev.includes(dayIdx) ? prev.filter((d) => d !== dayIdx) : [...prev, dayIdx].sort()
    );
  };

  return (
    <AmbientBackground intensity="dashboard">
      <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#16865A] dark:text-[#13C995]">
              Study Routine
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#0F1E28] dark:text-white mt-0.5">
              Study Reminders &amp; Schedule
            </h1>
            <p className="text-sm text-[#4B6370] dark:text-slate-400 mt-1">
              Build consistency with timezone-aware study reminders and quiet hours.
            </p>
          </div>
          <Link
            href="/settings#notifications"
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0F1B2E] text-xs font-semibold text-[#0F1E28] dark:text-slate-200 hover:border-[#16865A]/40 transition self-start sm:self-auto"
          >
            Notification Preferences →
          </Link>
        </div>

        {/* Browser Permission Status Banner */}
        <div className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/90 dark:bg-[#0F1B2E]/90 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-[#0F1E28] dark:text-white">
              Delivery Mode:{" "}
              {permStatus === "granted"
                ? "In-App & Browser Notifications Enabled"
                : permStatus === "denied"
                ? "In-App Only (Browser notifications blocked)"
                : permStatus === "unsupported"
                ? "In-App Only (Browser unsupported)"
                : "In-App Ready (Browser alerts optional)"}
            </p>
            <p className="text-[11px] text-[#4B6370] dark:text-slate-400">
              In-app reminders trigger inside CampusGrow; browser alerts require permission and an active browser session (background Web Push when completely closed requires server VAPID configuration).
            </p>
          </div>
          {permStatus === "default" && (
            <button
              type="button"
              onClick={handleEnableBrowserNotifications}
              className="px-3.5 py-2 rounded-xl bg-[#16865A] dark:bg-[#13C995] text-white dark:text-[#08111E] text-xs font-semibold shrink-0 cursor-pointer"
            >
              Enable Browser Alerts
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Create / Edit Form */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-5 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/90 dark:bg-[#0F1B2E]/90 p-5 sm:p-6 space-y-4 h-fit"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#0F1E28] dark:text-white">
                {editingId ? "Edit Reminder" : "New Study Reminder"}
              </h2>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>

            {errorMsg && (
              <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/40 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                {errorMsg}
              </div>
            )}
            {successMsg && (
              <div className="rounded-xl bg-emerald-50 dark:bg-[#13C995]/15 border border-emerald-200 dark:border-[#13C995]/30 px-3 py-2 text-xs text-[#0B7650] dark:text-[#13C995]">
                {successMsg}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold mb-1">Reminder Title *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Study DSA at 7:00 PM"
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 px-3 py-2 text-sm outline-none focus:border-[#16865A]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Subject or Learning Goal</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g., Operating Systems / Arrays"
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 px-3 py-2 text-sm outline-none focus:border-[#16865A]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Date</label>
                <input
                  type="date"
                  required
                  value={reminderDate}
                  onChange={(e) => setReminderDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 px-3 py-2 text-xs outline-none focus:border-[#16865A]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Time</label>
                <input
                  type="time"
                  required
                  value={reminderTime}
                  onChange={(e) => setReminderTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 px-3 py-2 text-xs outline-none focus:border-[#16865A]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Repeat Frequency</label>
              <select
                value={repeatFrequency}
                onChange={(e) => setRepeatFrequency(e.target.value as RepeatFrequency)}
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1524] px-3 py-2 text-xs outline-none focus:border-[#16865A]"
              >
                {(Object.keys(REPEAT_LABELS) as RepeatFrequency[]).map((key) => (
                  <option key={key} value={key}>
                    {REPEAT_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>

            {repeatFrequency === "custom" && (
              <div>
                <span className="block text-xs font-semibold mb-1.5">Select Days</span>
                <div className="flex flex-wrap gap-1.5">
                  {WEEKDAY_NAMES.map((dayName, idx) => (
                    <button
                      key={dayName}
                      type="button"
                      onClick={() => toggleDay(idx)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer transition ${
                        customDays.includes(idx)
                          ? "bg-[#16865A] dark:bg-[#13C995] text-white dark:text-[#08111E] border-[#16865A]"
                          : "bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300"
                      }`}
                    >
                      {dayName}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <p className="text-[11px] text-[#4B6370] dark:text-slate-400">
              Timezone: <span className="font-mono">{timezone}</span>
            </p>

            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-xl bg-[#16865A] hover:bg-[#0B7650] dark:bg-[#13C995] dark:hover:bg-[#10B981] text-white dark:text-[#08111E] py-2.5 text-xs font-semibold transition cursor-pointer disabled:opacity-60"
            >
              {saving ? "Saving..." : editingId ? "Save Changes" : "Create Study Reminder"}
            </button>
          </form>

          {/* Reminders List */}
          <div className="lg:col-span-7 space-y-3">
            {loading ? (
              <div className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/90 dark:bg-[#0F1B2E]/90 p-8 text-center text-xs text-slate-500">
                Loading reminders...
              </div>
            ) : reminders.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 dark:border-white/15 bg-white/70 dark:bg-[#0F1B2E]/60 p-8 text-center space-y-2">
                <p className="text-sm font-semibold text-[#0F1E28] dark:text-white">
                  No study reminders yet
                </p>
                <p className="text-xs text-[#4B6370] dark:text-slate-400 max-w-md mx-auto">
                  Create a reminder on the left — for example, &ldquo;Study DSA at 7:00 PM&rdquo; or &ldquo;Complete one Learning Hub lesson every morning&rdquo;.
                </p>
              </div>
            ) : (
              reminders.map((rem) => {
                const next = computeNextOccurrenceLabel(rem);
                return (
                  <div
                    key={rem.id}
                    className={`rounded-2xl border p-4 sm:p-5 transition ${
                      rem.enabled
                        ? "border-slate-200/80 dark:border-white/10 bg-white/90 dark:bg-[#0F1B2E]/90"
                        : "border-slate-200/50 dark:border-white/5 bg-slate-50/70 dark:bg-white/[0.02] opacity-75"
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-semibold text-[#0F1E28] dark:text-white">
                            {rem.title}
                          </h3>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-md ${
                              rem.enabled
                                ? "bg-emerald-50 dark:bg-[#13C995]/15 text-[#0B7650] dark:text-[#13C995]"
                                : "bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-400"
                            }`}
                          >
                            {rem.enabled ? "Active" : "Paused"}
                          </span>
                        </div>
                        {rem.subject && (
                          <p className="text-xs text-[#4B6370] dark:text-slate-400">
                            Goal: {rem.subject}
                          </p>
                        )}
                        <p className="text-xs text-[#4B6370] dark:text-slate-400">
                          {formatTime12h(rem.reminder_time)} · {REPEAT_LABELS[rem.repeat_frequency]}
                          {next ? ` · Next: ${next.displayLabel}` : ""}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleMarkDone(rem)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-[#13C995]/15 text-[#0B7650] dark:text-[#13C995] text-[11px] font-semibold cursor-pointer"
                        >
                          Done
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleEnabled(rem)}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-white/10 text-[11px] font-semibold cursor-pointer"
                        >
                          {rem.enabled ? "Pause" : "Resume"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStartEdit(rem)}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-white/10 text-[11px] font-semibold cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(rem.id)}
                          className="px-2.5 py-1 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-[11px] font-semibold cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </AmbientBackground>
  );
}
