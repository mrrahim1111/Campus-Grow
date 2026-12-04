import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import {
  computeNextOccurrenceLabel,
  getZonedParts,
  isWithinQuietHours,
  StudyReminder,
  NotificationPreferences,
} from "@/lib/reminders";

export const runtime = "nodejs";

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [{ data: reminders }, { data: prefs }] = await Promise.all([
      supabaseAdmin
        .from("study_reminders")
        .select("*")
        .eq("user_id", user.id)
        .order("reminder_date", { ascending: true })
        .order("reminder_time", { ascending: true }),
      supabaseAdmin
        .from("notification_preferences")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle(),
    ]);

    const list = (reminders || []) as StudyReminder[];
    const now = new Date();
    const dueReminders: StudyReminder[] = [];

    const effectivePrefs: NotificationPreferences = {
      browser_push_enabled: prefs?.browser_push_enabled ?? false,
      in_app_enabled: prefs?.in_app_enabled ?? true,
      study_reminders_enabled: prefs?.study_reminders_enabled ?? true,
      account_notifications_enabled: prefs?.account_notifications_enabled ?? true,
      reminder_frequency: prefs?.reminder_frequency ?? "normal",
      quiet_hours_start: prefs?.quiet_hours_start ?? "22:00",
      quiet_hours_end: prefs?.quiet_hours_end ?? "07:00",
      permission_state: prefs?.permission_state ?? "default",
    };

    // Evaluate due reminders on read & generate deduplicated in-app notification
    if (effectivePrefs.study_reminders_enabled && effectivePrefs.in_app_enabled) {
      for (const r of list) {
        if (!r.enabled) continue;
        const tz = r.timezone || "UTC";
        if (isWithinQuietHours(effectivePrefs, now, tz)) continue;

        const zoned = getZonedParts(now, tz);
        const occurrenceKey = `${zoned.dateStr}:${r.reminder_time}`;
        if (r.last_triggered_key === occurrenceKey) continue;

        const nextOcc = computeNextOccurrenceLabel(r, new Date(now.getTime() - 10 * 60 * 1000));
        if (
          nextOcc &&
          nextOcc.dateStr === zoned.dateStr &&
          zoned.timeStr >= r.reminder_time
        ) {
          // Only trigger if within 60-minute window after scheduled time to avoid stale floods
          const [rh, rm] = r.reminder_time.split(":").map(Number);
          const [nh, nm] = zoned.timeStr.split(":").map(Number);
          const diffMins = nh * 60 + nm - (rh * 60 + rm);
          if (diffMins >= 0 && diffMins <= 60) {
            await supabaseAdmin
              .from("study_reminders")
              .update({ last_triggered_key: occurrenceKey })
              .eq("id", r.id)
              .eq("user_id", user.id);

            await supabaseAdmin.from("user_notifications").insert({
              user_id: user.id,
              reminder_id: r.id,
              type: "study_reminder",
              title: r.title,
              body: r.subject
                ? `Scheduled study focus: ${r.subject}`
                : "Your scheduled CampusGrow study session is due now.",
              action_url: "/learning-hub",
            });

            dueReminders.push(r);
          }
        }
      }
    }

    // Find next upcoming reminder across all enabled reminders
    let nextUpcoming: {
      reminder: StudyReminder;
      displayLabel: string;
      sortKey: string;
    } | null = null;

    for (const r of list) {
      const next = computeNextOccurrenceLabel(r, now);
      if (next && (!nextUpcoming || next.sortKey < nextUpcoming.sortKey)) {
        nextUpcoming = {
          reminder: r,
          displayLabel: next.displayLabel,
          sortKey: next.sortKey,
        };
      }
    }

    return NextResponse.json({
      reminders: list,
      nextUpcoming,
      dueReminders,
    });
  } catch (err) {
    console.error("[Reminders GET Error]:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const title = String(body.title || "").trim();
    const subject = String(body.subject || "").trim();
    const reminderDate = String(body.reminder_date || "").trim();
    const reminderTime = String(body.reminder_time || "").trim();
    const repeatFrequency = body.repeat_frequency || "none";
    const customDays = Array.isArray(body.custom_days)
      ? body.custom_days.map(Number).filter((d: number) => d >= 0 && d <= 6)
      : [];
    const timezone = String(body.timezone || "UTC").trim();

    if (title.length < 2) {
      return NextResponse.json({ error: "Reminder title is required." }, { status: 400 });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(reminderDate)) {
      return NextResponse.json({ error: "Valid reminder date is required." }, { status: 400 });
    }
    if (!/^\d{2}:\d{2}$/.test(reminderTime)) {
      return NextResponse.json({ error: "Valid reminder time (HH:MM) is required." }, { status: 400 });
    }
    if (!["none", "daily", "weekdays", "weekends", "custom"].includes(repeatFrequency)) {
      return NextResponse.json({ error: "Invalid repeat frequency." }, { status: 400 });
    }

    const { data, error } = await supabaseAdmin
      .from("study_reminders")
      .insert({
        user_id: user.id,
        title,
        subject,
        reminder_date: reminderDate,
        reminder_time: reminderTime,
        repeat_frequency: repeatFrequency,
        custom_days: customDays,
        timezone,
        enabled: true,
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ reminder: data }, { status: 201 });
  } catch (err) {
    console.error("[Reminders POST Error]:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const id = String(body.id || "").trim();
    if (!id) {
      return NextResponse.json({ error: "Reminder ID is required" }, { status: 400 });
    }

    const updates: Record<string, unknown> = {};
    if (typeof body.title === "string") updates.title = body.title.trim();
    if (typeof body.subject === "string") updates.subject = body.subject.trim();
    if (typeof body.reminder_date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.reminder_date)) {
      updates.reminder_date = body.reminder_date;
    }
    if (typeof body.reminder_time === "string" && /^\d{2}:\d{2}$/.test(body.reminder_time)) {
      updates.reminder_time = body.reminder_time;
    }
    if (
      typeof body.repeat_frequency === "string" &&
      ["none", "daily", "weekdays", "weekends", "custom"].includes(body.repeat_frequency)
    ) {
      updates.repeat_frequency = body.repeat_frequency;
    }
    if (Array.isArray(body.custom_days)) {
      updates.custom_days = body.custom_days.map(Number).filter((d: number) => d >= 0 && d <= 6);
    }
    if (typeof body.timezone === "string") updates.timezone = body.timezone.trim();
    if (typeof body.enabled === "boolean") updates.enabled = body.enabled;
    if (body.markCompleted === true) {
      updates.last_completed_at = new Date().toISOString();
    }

    const { data, error } = await supabaseAdmin
      .from("study_reminders")
      .update(updates)
      .eq("id", id)
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (error || !data) {
      return NextResponse.json({ error: error?.message || "Reminder not found" }, { status: 404 });
    }

    return NextResponse.json({ reminder: data });
  } catch (err) {
    console.error("[Reminders PATCH Error]:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Reminder ID is required" }, { status: 400 });
    }

    const { error } = await supabaseAdmin
      .from("study_reminders")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[Reminders DELETE Error]:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
