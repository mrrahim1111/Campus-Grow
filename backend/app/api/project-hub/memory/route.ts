import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const projectId = req.nextUrl.searchParams.get("projectId");
    if (!projectId) {
      return NextResponse.json({ error: "projectId is required" }, { status: 400 });
    }

    const [{ data: memory }, { data: snapshots }, { data: runs }] = await Promise.all([
      supabaseAdmin
        .from("ide_project_memory")
        .select("*")
        .eq("project_id", projectId)
        .eq("user_id", user.id)
        .maybeSingle(),
      supabaseAdmin
        .from("ide_project_snapshots")
        .select("id, label, files, created_at")
        .eq("project_id", projectId)
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(15),
      supabaseAdmin
        .from("ide_agent_runs")
        .select("id, mode, prompt, status, tasks, changed_files, credits_charged, created_at, completed_at")
        .eq("project_id", projectId)
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(10),
    ]);

    return NextResponse.json({
      memory: memory || null,
      snapshots: snapshots || [],
      runs: runs || [],
    });
  } catch (err) {
    console.error("[Project Memory GET Error]:", err);
    return NextResponse.json({ error: "Failed to load project memory" }, { status: 500 });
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
    const { action, projectId, label, files, memory } = body;

    if (!projectId) {
      return NextResponse.json({ error: "projectId is required" }, { status: 400 });
    }

    if (action === "snapshot") {
      const { data: snap, error } = await supabaseAdmin
        .from("ide_project_snapshots")
        .insert({
          project_id: projectId,
          user_id: user.id,
          label: String(label || `Snapshot ${new Date().toLocaleTimeString()}`).slice(0, 120),
          files: files || {},
        })
        .select("id, label, files, created_at")
        .single();

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      return NextResponse.json({ snapshot: snap });
    }

    if (action === "memory" && memory) {
      const { data: saved, error } = await supabaseAdmin
        .from("ide_project_memory")
        .upsert(
          {
            project_id: projectId,
            user_id: user.id,
            requirements: Array.isArray(memory.requirements) ? memory.requirements : [],
            selected_stack: Array.isArray(memory.selected_stack) ? memory.selected_stack : [],
            architecture_decisions: Array.isArray(memory.architecture_decisions) ? memory.architecture_decisions : [],
            completed_tasks: Array.isArray(memory.completed_tasks) ? memory.completed_tasks : [],
            pending_tasks: Array.isArray(memory.pending_tasks) ? memory.pending_tasks : [],
            previous_errors: Array.isArray(memory.previous_errors) ? memory.previous_errors : [],
            user_instructions: String(memory.user_instructions || ""),
            updated_at: new Date().toISOString(),
          },
          { onConflict: "project_id" }
        )
        .select("*")
        .single();

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      return NextResponse.json({ memory: saved });
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch (err) {
    console.error("[Project Memory POST Error]:", err);
    return NextResponse.json({ error: "Failed to persist project memory" }, { status: 500 });
  }
}
