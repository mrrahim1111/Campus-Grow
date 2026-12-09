import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/supabase/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

export async function POST(req: NextRequest) {
  try {
    const { user } = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const platform = body?.platform;
    const token = typeof body?.token === "string" ? body.token.trim() : "";
    const deviceName = typeof body?.deviceName === "string" ? body.deviceName.trim().slice(0, 120) : "";

    if (!["ios", "android", "web"].includes(platform)) {
      return NextResponse.json({ error: "Invalid platform (ios | android | web)." }, { status: 400 });
    }
    if (!token || token.length > 1024) {
      return NextResponse.json({ error: "Valid push token is required." }, { status: 400 });
    }

    const { data, error } = await supabaseAdmin
      .from("device_push_tokens")
      .upsert(
        {
          user_id: user.id,
          platform,
          token,
          device_name: deviceName,
          enabled: true,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id,token" }
      )
      .select("id, platform, enabled, updated_at")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ registered: true, device: data });
  } catch (err) {
    console.error("[Push Token Register Error]:", err);
    return NextResponse.json({ error: "Failed to register push token" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { user } = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const token = req.nextUrl.searchParams.get("token")?.trim();
    if (!token) {
      return NextResponse.json({ error: "token query param is required" }, { status: 400 });
    }

    await supabaseAdmin
      .from("device_push_tokens")
      .delete()
      .eq("user_id", user.id)
      .eq("token", token);

    return NextResponse.json({ unregistered: true });
  } catch (err) {
    console.error("[Push Token Unregister Error]:", err);
    return NextResponse.json({ error: "Failed to unregister push token" }, { status: 500 });
  }
}
