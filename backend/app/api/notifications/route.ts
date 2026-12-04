import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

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

    const [{ data: prefs }, { data: notifications }] = await Promise.all([
      supabaseAdmin
        .from("notification_preferences")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle(),
      supabaseAdmin
        .from("user_notifications")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

    const items = notifications || [];
    const unreadCount = items.filter((n) => !n.read_at).length;

    return NextResponse.json({
      preferences: prefs || {
        browser_push_enabled: false,
        in_app_enabled: true,
        study_reminders_enabled: true,
        account_notifications_enabled: true,
        reminder_frequency: "normal",
        quiet_hours_start: "22:00",
        quiet_hours_end: "07:00",
        permission_state: "default",
      },
      notifications: items,
      unreadCount,
    });
  } catch (err) {
    console.error("[Notifications GET Error]:", err);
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
    const permissionState = ["default", "granted", "denied", "later"].includes(
      body.permissionState
    )
      ? body.permissionState
      : "later";
    const browserPushEnabled = Boolean(body.browserPushEnabled && permissionState === "granted");

    await Promise.all([
      supabaseAdmin.from("notification_preferences").upsert({
        user_id: user.id,
        permission_state: permissionState,
        browser_push_enabled: browserPushEnabled,
      }),
      supabaseAdmin
        .from("profiles")
        .update({ notification_permission_asked: true })
        .eq("id", user.id),
    ]);

    return NextResponse.json({ ok: true, permissionState, browserPushEnabled });
  } catch (err) {
    console.error("[Notifications POST Error]:", err);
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

    if (body.markAllRead === true) {
      await supabaseAdmin
        .from("user_notifications")
        .update({ read_at: new Date().toISOString() })
        .eq("user_id", user.id)
        .is("read_at", null);
      return NextResponse.json({ ok: true });
    }

    if (Array.isArray(body.markReadIds) && body.markReadIds.length > 0) {
      await supabaseAdmin
        .from("user_notifications")
        .update({ read_at: new Date().toISOString() })
        .eq("user_id", user.id)
        .in("id", body.markReadIds);
      return NextResponse.json({ ok: true });
    }

    const prefUpdates: Record<string, unknown> = { user_id: user.id };
    if (typeof body.browser_push_enabled === "boolean") {
      prefUpdates.browser_push_enabled = body.browser_push_enabled;
    }
    if (typeof body.in_app_enabled === "boolean") {
      prefUpdates.in_app_enabled = body.in_app_enabled;
    }
    if (typeof body.study_reminders_enabled === "boolean") {
      prefUpdates.study_reminders_enabled = body.study_reminders_enabled;
    }
    if (typeof body.account_notifications_enabled === "boolean") {
      prefUpdates.account_notifications_enabled = body.account_notifications_enabled;
    }
    if (["minimal", "normal", "proactive"].includes(body.reminder_frequency)) {
      prefUpdates.reminder_frequency = body.reminder_frequency;
    }
    if (typeof body.quiet_hours_start === "string") {
      prefUpdates.quiet_hours_start = body.quiet_hours_start;
    }
    if (typeof body.quiet_hours_end === "string") {
      prefUpdates.quiet_hours_end = body.quiet_hours_end;
    }
    if (["default", "granted", "denied", "later"].includes(body.permission_state)) {
      prefUpdates.permission_state = body.permission_state;
    }

    const { data, error } = await supabaseAdmin
      .from("notification_preferences")
      .upsert(prefUpdates)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ preferences: data });
  } catch (err) {
    console.error("[Notifications PATCH Error]:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
