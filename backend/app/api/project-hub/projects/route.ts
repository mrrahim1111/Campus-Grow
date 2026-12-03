import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

export async function GET(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const projectId = req.nextUrl.searchParams.get("projectId");

  try {
    if (projectId) {
      const { data: project } = await supabaseAdmin
        .from("ide_projects")
        .select("*")
        .eq("id", projectId)
        .eq("user_id", user.id)
        .maybeSingle();

      if (!project) {
        return NextResponse.json({ error: "Project not found" }, { status: 404 });
      }

      const { data: files } = await supabaseAdmin
        .from("ide_project_files")
        .select("*")
        .eq("project_id", projectId)
        .eq("user_id", user.id)
        .order("path", { ascending: true });

      return NextResponse.json({ project, files: files || [] });
    }

    const { data: projects, error } = await supabaseAdmin
      .from("ide_projects")
      .select("id, title, description, prompt, primary_language, status, credits_spent, created_at, updated_at")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false })
      .limit(30);

    if (error) {
      return NextResponse.json({ projects: [], persistenceAvailable: false });
    }

    return NextResponse.json({
      projects: projects || [],
      persistenceAvailable: true,
    });
  } catch {
    return NextResponse.json({ projects: [], persistenceAvailable: false });
  }
}

export async function PATCH(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const { projectId, title, files } = body as {
    projectId?: string;
    title?: string;
    files?: Record<string, { content: string; language?: string }>;
  };

  if (!projectId) {
    return NextResponse.json({ error: "projectId is required" }, { status: 400 });
  }

  const { data: existing } = await supabaseAdmin
    .from("ide_projects")
    .select("id")
    .eq("id", projectId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  if (title && title.trim()) {
    await supabaseAdmin
      .from("ide_projects")
      .update({ title: title.trim(), updated_at: new Date().toISOString() })
      .eq("id", projectId)
      .eq("user_id", user.id);
  }

  if (files && typeof files === "object") {
    const incomingPaths = Object.keys(files);
    // Delete removed files
    const { data: currentFiles } = await supabaseAdmin
      .from("ide_project_files")
      .select("path")
      .eq("project_id", projectId)
      .eq("user_id", user.id);

    const toDelete = (currentFiles || [])
      .map((f) => f.path)
      .filter((p) => !incomingPaths.includes(p));

    if (toDelete.length > 0) {
      await supabaseAdmin
        .from("ide_project_files")
        .delete()
        .eq("project_id", projectId)
        .eq("user_id", user.id)
        .in("path", toDelete);
    }

    const rows = incomingPaths.map((p) => ({
      project_id: projectId,
      user_id: user.id,
      path: p,
      language: files[p].language || "plaintext",
      content: files[p].content || "",
      size_bytes: (files[p].content || "").length,
      updated_at: new Date().toISOString(),
    }));

    if (rows.length > 0) {
      await supabaseAdmin
        .from("ide_project_files")
        .upsert(rows, { onConflict: "project_id,path" });
    }
  }

  return NextResponse.json({ saved: true });
}

export async function DELETE(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const projectId = req.nextUrl.searchParams.get("projectId");
  if (!projectId) {
    return NextResponse.json({ error: "projectId is required" }, { status: 400 });
  }

  await supabaseAdmin
    .from("ide_projects")
    .delete()
    .eq("id", projectId)
    .eq("user_id", user.id);

  return NextResponse.json({ deleted: true });
}
