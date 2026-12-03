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

  const conversationId = req.nextUrl.searchParams.get("conversationId");

  try {
    if (conversationId) {
      const { data: convo } = await supabaseAdmin
        .from("mentor_conversations")
        .select("*")
        .eq("id", conversationId)
        .eq("user_id", user.id)
        .maybeSingle();

      if (!convo) {
        return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
      }

      const { data: messages } = await supabaseAdmin
        .from("mentor_messages")
        .select("*")
        .eq("conversation_id", conversationId)
        .eq("user_id", user.id)
        .order("created_at", { ascending: true });

      return NextResponse.json({ conversation: convo, messages: messages || [] });
    }

    const { data: conversations, error } = await supabaseAdmin
      .from("mentor_conversations")
      .select("id, title, persona, context_lesson, context_year, total_credits, created_at, updated_at")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false })
      .limit(30);

    if (error) {
      return NextResponse.json({ conversations: [], persistenceAvailable: false });
    }

    return NextResponse.json({
      conversations: conversations || [],
      persistenceAvailable: true,
    });
  } catch {
    return NextResponse.json({ conversations: [], persistenceAvailable: false });
  }
}

export async function DELETE(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const conversationId = req.nextUrl.searchParams.get("conversationId");
  if (!conversationId) {
    return NextResponse.json({ error: "conversationId required" }, { status: 400 });
  }

  await supabaseAdmin
    .from("mentor_conversations")
    .delete()
    .eq("id", conversationId)
    .eq("user_id", user.id);

  return NextResponse.json({ deleted: true });
}
