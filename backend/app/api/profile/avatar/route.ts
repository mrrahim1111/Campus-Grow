import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const MAX_BYTES = 2 * 1024 * 1024;
const ALLOWED_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("avatar_url")
      .eq("id", user.id)
      .single();

    const stored = profile?.avatar_url;
    if (!stored || !stored.startsWith("storage:")) {
      return NextResponse.json({ error: "Avatar not found" }, { status: 404 });
    }

    const objectPath = stored.slice("storage:".length);
    if (!objectPath.startsWith(`${user.id}/`)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { data, error } = await supabaseAdmin.storage
      .from("avatars")
      .download(objectPath);

    if (error || !data) {
      return NextResponse.json({ error: "Failed to read avatar" }, { status: 404 });
    }

    const ext = objectPath.split(".").pop()?.toLowerCase();
    const contentType =
      ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";

    const arrayBuffer = await data.arrayBuffer();
    return new NextResponse(arrayBuffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch (err) {
    console.error("[Avatar GET Error]:", err);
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

    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No image file provided" }, { status: 400 });
    }

    const ext = ALLOWED_MIME[file.type];
    if (!ext) {
      return NextResponse.json(
        { error: "Unsupported format. Upload JPG, PNG, or WEBP." },
        { status: 400 }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Image exceeds the 2 MB maximum size." },
        { status: 400 }
      );
    }

    const objectPath = `${user.id}/avatar-${Date.now()}.${ext}`;
    const bytes = await file.arrayBuffer();

    const { error: uploadError } = await supabaseAdmin.storage
      .from("avatars")
      .upload(objectPath, bytes, {
        contentType: file.type,
        upsert: true,
      });

    if (uploadError) {
      return NextResponse.json(
        { error: uploadError.message || "Storage upload failed" },
        { status: 500 }
      );
    }

    const storageRef = `storage:${objectPath}`;
    const { error: profileError } = await supabaseAdmin
      .from("profiles")
      .update({
        avatar_url: storageRef,
        avatar_type: "uploaded",
        updated_at: new Date().toISOString(),
      })
      .eq("id", user.id);

    if (profileError) {
      return NextResponse.json(
        { error: profileError.message || "Failed to link uploaded avatar" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      avatarUrl: storageRef,
      avatarType: "uploaded",
    });
  } catch (err) {
    console.error("[Avatar POST Error]:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("avatar_url")
      .eq("id", user.id)
      .single();

    if (profile?.avatar_url?.startsWith("storage:")) {
      const objectPath = profile.avatar_url.slice("storage:".length);
      if (objectPath.startsWith(`${user.id}/`)) {
        await supabaseAdmin.storage.from("avatars").remove([objectPath]);
      }
    }

    await supabaseAdmin
      .from("profiles")
      .update({
        avatar_url: "generated:emerald",
        avatar_type: "generated",
        updated_at: new Date().toISOString(),
      })
      .eq("id", user.id);

    return NextResponse.json({
      ok: true,
      avatarUrl: "generated:emerald",
      avatarType: "generated",
    });
  } catch (err) {
    console.error("[Avatar DELETE Error]:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
