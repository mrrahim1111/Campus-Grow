import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import {
  generateInteractiveCurriculumMentorReply,
  MentorMode,
  StudentProfile,
} from "@/lib/mentorKnowledgeEngine";
import {
  resolveModel,
  streamTextFromProvider,
  generateCompletion,
} from "@/lib/ai/providers";
import {
  consumeCredits,
  estimateOperationCost,
  refundCredits,
} from "@/lib/credits";

export const runtime = "nodejs";

interface ChatRequestBody {
  message: string;
  mode?: MentorMode;
  persona?: "architect" | "eli5" | "faang" | "doctor";
  preferredModelId?: string;
  conversationId?: string;
  operationId?: string;
  stream?: boolean;
  lessonContext?: {
    lessonId?: string;
    lessonTitle?: string;
    language?: string;
  };
  profile?: StudentProfile;
  history?: Array<{ sender: "mentor" | "student"; text: string }>;
}

const PERSONA_PROMPTS: Record<string, string> = {
  architect:
    "You are a Senior Principal Software Architect mentoring an engineering student. Explain concepts clearly step-by-step, cover internal mechanics, scalability trade-offs, edge cases, and clean production patterns.",
  eli5:
    "You are CampusGrow's Intuitive Engineering Mentor. Start with a vivid real-world mental model/analogy, then build up to crystal-clear technical mechanics, clean code examples, dry runs, and best practices.",
  faang:
    "You are a FAANG Technical Mentor & Interview Coach. Focus on algorithmic intuition, time & space Big-O complexity, boundary conditions, dry runs, and clean optimal solutions.",
  doctor:
    "You are a Code Doctor & Debugging Specialist. Diagnose compiler errors, runtime crashes, memory bugs, and logic flaws line-by-line, showing exact fixes and how to verify them.",
};

function buildSafeProfile(
  bodyProfile: StudentProfile | undefined,
  dbProfile: {
    name?: string | null;
    branch?: string | null;
    year?: string | null;
  } | null,
  completedCount: number
): StudentProfile {
  return {
    name: dbProfile?.name || bodyProfile?.name || "Student",
    branch: dbProfile?.branch || bodyProfile?.branch || "Computer Science",
    year: dbProfile?.year || bodyProfile?.year || "Engineering",
    goal: bodyProfile?.goal || "Industry Readiness",
    interests: Array.isArray(bodyProfile?.interests) ? bodyProfile.interests.slice(0, 6) : [],
    completedLessons: completedCount || bodyProfile?.completedLessons || 0,
  };
}

export async function POST(req: NextRequest) {
  let chargedUserId: string | null = null;
  let chargedOperationId: string | null = null;

  try {
    const body: ChatRequestBody = await req.json();
    const {
      message,
      mode = "EXPLAIN",
      persona = "eli5",
      preferredModelId,
      conversationId: incomingConversationId,
      operationId: incomingOpId,
      stream = false,
      lessonContext,
      profile,
      history = [],
    } = body;

    if (!message || typeof message !== "string" || !message.trim()) {
      return NextResponse.json({ error: "Message is required." }, { status: 400 });
    }

    const trimmedMsg = message.trim();
    const supabase = await createClient();
    let {
      data: { user },
    } = await supabase.auth.getUser();

    // Support Bearer token authentication for Flutter mobile clients
    if (!user) {
      const authHeader = req.headers.get("authorization");
      const bearerToken = authHeader?.startsWith("Bearer ")
        ? authHeader.slice(7).trim()
        : null;
      if (bearerToken) {
        const {
          data: { user: tokenUser },
        } = await supabaseAdmin.auth.getUser(bearerToken);
        user = tokenUser;
      }
    }

    // Load authorized student context from Supabase (never expose private credentials/secrets)
    let dbProfile: { name?: string | null; branch?: string | null; year?: string | null } | null = null;
    let completedLessonsCount = 0;

    if (user) {
      const [{ data: prof }, { count }] = await Promise.all([
        supabaseAdmin
          .from("profiles")
          .select("name, branch, year")
          .eq("id", user.id)
          .maybeSingle(),
        supabaseAdmin
          .from("lesson_progress")
          .select("id", { count: "exact", head: true })
          .eq("user_id", user.id)
          .eq("completed", true),
      ]);
      dbProfile = prof;
      completedLessonsCount = count || 0;
    }

    const studentProfile = buildSafeProfile(profile, dbProfile, completedLessonsCount);
    const modelDescriptor = resolveModel(preferredModelId);

    // Server-side atomic credit accounting for authenticated users
    const operationId = incomingOpId || `mentor:${crypto.randomUUID()}`;
    const estimate = estimateOperationCost({
      actionType: "mentor_message",
      prompt: trimmedMsg,
      preferredModelId: modelDescriptor.id,
    });

    let remainingCredits: number | undefined;
    if (user) {
      const charge = await consumeCredits({
        userId: user.id,
        operationId,
        cost: estimate.estimatedCredits,
        actionType: "mentor_message",
        reason: `AI Mentor (${persona}, ${modelDescriptor.label})`,
        metadata: {
          mode,
          persona,
          model: modelDescriptor.id,
          lessonId: lessonContext?.lessonId || null,
        },
      });

      if (!charge.ok) {
        return NextResponse.json(
          {
            error: "Insufficient CG Points. Please review your plan or wait for renewal.",
            code: "INSUFFICIENT_CREDITS",
            balance: charge.balance,
            required: charge.required,
            plan: charge.plan,
          },
          { status: 402 }
        );
      }

      chargedUserId = user.id;
      chargedOperationId = operationId;
      remainingCredits = charge.balance;
    }

    // Ensure or create persistent conversation thread for authenticated user
    let activeConversationId = incomingConversationId || null;
    if (user) {
      try {
        if (!activeConversationId) {
          const title = trimmedMsg.slice(0, 64) + (trimmedMsg.length > 64 ? "..." : "");
          const { data: createdConvo } = await supabaseAdmin
            .from("mentor_conversations")
            .insert({
              user_id: user.id,
              title,
              persona,
              context_lesson: lessonContext?.lessonTitle || lessonContext?.lessonId || null,
              context_year: studentProfile.year || null,
              context_lang: lessonContext?.language || null,
              total_credits: estimate.estimatedCredits,
            })
            .select("id")
            .single();
          if (createdConvo?.id) activeConversationId = createdConvo.id;
        }

        if (activeConversationId) {
          await supabaseAdmin.from("mentor_messages").insert({
            conversation_id: activeConversationId,
            user_id: user.id,
            role: "user",
            content: trimmedMsg,
            credits_charged: 0,
          });
        }
      } catch {
        // Persist gracefully even if tables are pending migration
      }
    }

    const lessonLine = lessonContext?.lessonTitle
      ? `- Current Lesson: ${lessonContext.lessonTitle} (${lessonContext.language || "General CS"})`
      : "";

    const systemInstruction = `${PERSONA_PROMPTS[persona] || PERSONA_PROMPTS.eli5}
You are CampusGrow's Advanced AI Engineering Mentor.
Student Context (authorized educational metadata only):
- Engineering Year: ${studentProfile.year}
- Branch: ${studentProfile.branch}
- Completed Lessons: ${studentProfile.completedLessons}
${lessonLine}

Guidelines:
1. Use crystal-clear Markdown headings, bullet points, step-by-step reasoning, and fenced code blocks with the language specified.
2. When explaining code or algorithms, walk through a short dry run and mention time/space complexity & edge cases.
3. Adapt depth directly to the student's question.`;

    const recentMessages = [
      ...history.slice(-8).map((h) => ({
        role: (h.sender === "mentor" ? "assistant" : "user") as "user" | "assistant",
        content: h.text,
      })),
      { role: "user" as const, content: `[Mode: ${mode}] ${trimmedMsg}` },
    ];

    // ── STREAMING SSE MODE (when client requests stream: true) ────────────────
    if (stream) {
      const encoder = new TextEncoder();
      const readable = new ReadableStream({
        async start(controller) {
          const sendEvent = (event: string, data: unknown) => {
            controller.enqueue(
              encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
            );
          };

          sendEvent("meta", {
            conversationId: activeConversationId,
            operationId,
            model: modelDescriptor.id,
            modelLabel: modelDescriptor.label,
            provider: modelDescriptor.provider,
            creditsCharged: estimate.estimatedCredits,
            remainingCredits,
          });

          try {
            let finalText = "";
            let finalModel = modelDescriptor.id;
            let finalProvider = modelDescriptor.provider;
            let tokensUsed = 0;
            let structuredExtras: Record<string, unknown> = {};

            if (modelDescriptor.provider !== "builtin") {
              try {
                for await (const part of streamTextFromProvider({
                  systemInstruction,
                  messages: recentMessages,
                  preferredModelId: modelDescriptor.id,
                })) {
                  if (part.chunk) {
                    finalText += part.chunk;
                    sendEvent("delta", { text: part.chunk });
                  }
                  if (part.result) {
                    finalText = part.result.text || finalText;
                    finalModel = part.result.model;
                    finalProvider = part.result.provider;
                    tokensUsed = part.result.tokensInput + part.result.tokensOutput;
                  }
                }
              } catch (providerErr) {
                console.warn("[Mentor Stream Provider Fallback]:", providerErr);
                // Honest fallback to Built-in CampusGrow Engine
                const local = generateInteractiveCurriculumMentorReply(
                  trimmedMsg,
                  mode,
                  studentProfile
                );
                finalModel = "campusgrow-engine-v2";
                finalProvider = "builtin";
                finalText = formatLocalMarkdown(local);
                structuredExtras = {
                  analogy: local.analogy,
                  visualDiagram: local.visualDiagram,
                  codeSnippet: local.codeSnippet,
                  quiz: local.quiz,
                  followUps: local.followUps,
                };
                for (const piece of chunkText(finalText, 24)) {
                  sendEvent("delta", { text: piece });
                  await sleep(14);
                }
              }
            } else {
              const local = generateInteractiveCurriculumMentorReply(
                trimmedMsg,
                mode,
                studentProfile
              );
              finalModel = "campusgrow-engine-v2";
              finalProvider = "builtin";
              finalText = formatLocalMarkdown(local);
              structuredExtras = {
                analogy: local.analogy,
                visualDiagram: local.visualDiagram,
                codeSnippet: local.codeSnippet,
                quiz: local.quiz,
                followUps: local.followUps,
              };
              for (const piece of chunkText(finalText, 24)) {
                sendEvent("delta", { text: piece });
                await sleep(14);
              }
            }

            if (user && activeConversationId) {
              try {
                await supabaseAdmin.from("mentor_messages").insert({
                  conversation_id: activeConversationId,
                  user_id: user.id,
                  role: "assistant",
                  content: finalText,
                  payload: structuredExtras,
                  model_used: finalModel,
                  tokens_used: tokensUsed,
                  credits_charged: estimate.estimatedCredits,
                });
                await supabaseAdmin
                  .from("mentor_conversations")
                  .update({ updated_at: new Date().toISOString() })
                  .eq("id", activeConversationId);
              } catch {
                // ignore
              }
            }

            sendEvent("done", {
              conversationId: activeConversationId,
              text: finalText,
              model: finalModel,
              provider: finalProvider,
              tokensUsed,
              creditsCharged: estimate.estimatedCredits,
              remainingCredits,
              ...structuredExtras,
            });
          } catch (err) {
            if (chargedUserId && chargedOperationId) {
              const refund = await refundCredits({
                userId: chargedUserId,
                operationId: chargedOperationId,
                reason: "Automatic refund after failed AI Mentor response",
              });
              remainingCredits = refund.balance ?? remainingCredits;
            }
            sendEvent("error", {
              error: err instanceof Error ? err.message : "Mentor generation failed",
              refunded: Boolean(chargedUserId),
              remainingCredits,
            });
          } finally {
            controller.close();
          }
        },
      });

      return new Response(readable, {
        headers: {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive",
        },
      });
    }

    // ── STANDARD JSON MODE (Backwards compatible for Mobile / API clients) ───
    if (modelDescriptor.provider !== "builtin") {
      try {
        const completion = await generateCompletion({
          systemInstruction,
          messages: recentMessages,
          preferredModelId: modelDescriptor.id,
        });

        if (user && activeConversationId) {
          try {
            await supabaseAdmin.from("mentor_messages").insert({
              conversation_id: activeConversationId,
              user_id: user.id,
              role: "assistant",
              content: completion.text,
              model_used: completion.model,
              tokens_used: completion.tokensInput + completion.tokensOutput,
              credits_charged: estimate.estimatedCredits,
            });
          } catch {
            // ignore
          }
        }

        return NextResponse.json({
          source: completion.provider,
          model: completion.model,
          reply: completion.text,
          text: completion.text,
          conversationId: activeConversationId,
          remainingCredits,
          creditsCharged: estimate.estimatedCredits,
        });
      } catch (err) {
        console.warn("[Mentor JSON Provider Fallback]:", err);
      }
    }

    const fallbackResult = generateInteractiveCurriculumMentorReply(
      trimmedMsg,
      mode,
      studentProfile
    );

    if (user && activeConversationId) {
      try {
        await supabaseAdmin.from("mentor_messages").insert({
          conversation_id: activeConversationId,
          user_id: user.id,
          role: "assistant",
          content: fallbackResult.text,
          payload: fallbackResult,
          model_used: "campusgrow-engine-v2",
          credits_charged: estimate.estimatedCredits,
        });
      } catch {
        // ignore
      }
    }

    return NextResponse.json({
      source: "builtin",
      model: "campusgrow-engine-v2",
      conversationId: activeConversationId,
      remainingCredits,
      creditsCharged: estimate.estimatedCredits,
      ...fallbackResult,
    });
  } catch (error) {
    if (chargedUserId && chargedOperationId) {
      await refundCredits({
        userId: chargedUserId,
        operationId: chargedOperationId,
        reason: "Automatic refund after Mentor API exception",
      });
    }
    console.error("AI Mentor API error:", error);
    return NextResponse.json(
      { error: "Unable to generate AI response at this moment. Credits refunded if charged." },
      { status: 500 }
    );
  }
}

function formatLocalMarkdown(
  result: ReturnType<typeof generateInteractiveCurriculumMentorReply>
): string {
  const sections: string[] = [result.text];
  if (result.analogy) {
    sections.push(`> **Real-World Analogy:** ${result.analogy}`);
  }
  if (result.visualDiagram) {
    sections.push(`\`\`\`text\n${result.visualDiagram}\n\`\`\``);
  }
  if (result.codeSnippet?.code) {
    const title = result.codeSnippet.title ? `**${result.codeSnippet.title}**\n\n` : "";
    sections.push(
      `${title}\`\`\`${result.codeSnippet.lang || "text"}\n${result.codeSnippet.code}\n\`\`\``
    );
  }
  return sections.join("\n\n");
}

function chunkText(text: string, size: number): string[] {
  const out: string[] = [];
  for (let i = 0; i < text.length; i += size) {
    out.push(text.slice(i, i + size));
  }
  return out;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
