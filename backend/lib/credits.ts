// Server-side Credit Accounting & Cost Estimation Engine
// Shared by AI Mentor, Project Hub Autonomous IDE Agent, and Subscription Dashboard.

import { supabaseAdmin } from "@/lib/supabase/admin";
import { resolveModel } from "@/lib/ai/providers";

export type CreditActionType =
  | "mentor_message"
  | "project_plan"
  | "project_generate"
  | "project_edit"
  | "project_debug"
  | "project_run"
  | "subscription_grant"
  | "refund";

export const PLAN_ALLOWANCES = {
  free: {
    plan: "free" as const,
    label: "Free Starter",
    monthlyCredits: 60,
    description: "Core Learning Hub access, 60 monthly CG Points across AI Mentor & starter Project Hub runs.",
  },
  pro: {
    plan: "pro" as const,
    label: "CampusGrow Pro",
    monthlyCredits: 600,
    description:
      "600 monthly CG Points — calibrated for ~3 substantial multi-file AI IDE projects (planning, generation, iterative edits & debug loops) plus extensive AI Mentor sessions.",
  },
};

export interface CreditWalletSnapshot {
  userId: string;
  plan: "free" | "pro";
  balance: number;
  monthlyAllowance: number;
  usedThisPeriod: number;
  lifetimeUsed: number;
  periodStart: string;
  periodEnd: string;
  ledgerBackend: "supabase-rpc" | "fallback";
}

export interface CreditTransactionRecord {
  id: string;
  operation_id: string;
  action_type: string;
  credits_delta: number;
  balance_after: number;
  status: string;
  reason: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface CostEstimate {
  actionType: CreditActionType;
  estimatedCredits: number;
  minCredits: number;
  maxCredits: number;
  modelLabel: string;
  complexity: "standard" | "moderate" | "substantial";
  explanation: string;
  requiresConfirmation: boolean;
}

/**
 * Estimates credit cost transparently before running an AI operation.
 * Measured dynamically from prompt complexity, context size, and selected model capability tier.
 */
export function estimateOperationCost(params: {
  actionType: CreditActionType;
  prompt?: string;
  fileCount?: number;
  preferredModelId?: string;
}): CostEstimate {
  const model = resolveModel(params.preferredModelId);
  const multiplier = model.creditMultiplier;
  const promptLen = (params.prompt || "").trim().length;
  const lower = (params.prompt || "").toLowerCase();

  if (params.actionType === "mentor_message") {
    const base = promptLen > 1200 ? 2 : 1;
    const est = base * multiplier;
    return {
      actionType: "mentor_message",
      estimatedCredits: est,
      minCredits: est,
      maxCredits: est,
      modelLabel: model.label,
      complexity: base > 1 ? "moderate" : "standard",
      explanation: `${base} base CG Point${base === 1 ? "" : "s"} × ${multiplier}x (${model.label})`,
      requiresConfirmation: false,
    };
  }

  if (params.actionType === "project_plan") {
    const est = 5 * multiplier;
    return {
      actionType: "project_plan",
      estimatedCredits: est,
      minCredits: est,
      maxCredits: est + 3,
      modelLabel: model.label,
      complexity: "standard",
      explanation: "Architecture analysis, requirements check, and file tree planning.",
      requiresConfirmation: false,
    };
  }

  if (params.actionType === "project_edit") {
    const contextFactor = (params.fileCount || 1) > 8 ? 2 : 0;
    const est = (8 + contextFactor) * multiplier;
    return {
      actionType: "project_edit",
      estimatedCredits: est,
      minCredits: 6,
      maxCredits: est + 6,
      modelLabel: model.label,
      complexity: "moderate",
      explanation: "Targeted multi-file inspection, diff planning, edits, and re-validation.",
      requiresConfirmation: false,
    };
  }

  if (params.actionType === "project_debug") {
    const est = 6 * multiplier;
    return {
      actionType: "project_debug",
      estimatedCredits: est,
      minCredits: 4,
      maxCredits: est + 4,
      modelLabel: model.label,
      complexity: "moderate",
      explanation: "Compiler/runtime error diagnosis, patch synthesis, and re-test loop.",
      requiresConfirmation: false,
    };
  }

  // project_generate — substantial multi-file full project generation
  const fullStackKeywords = [
    "auth",
    "database",
    "postgres",
    "supabase",
    "analytics",
    "dashboard",
    "api",
    "responsive",
    "stripe",
    "admin",
    "docker",
    "microservice",
    "test",
  ];
  const featureMatches = fullStackKeywords.filter((k) => lower.includes(k)).length;
  const complexity: CostEstimate["complexity"] =
    featureMatches >= 3 || promptLen > 240
      ? "substantial"
      : featureMatches >= 1 || promptLen > 80
      ? "moderate"
      : "standard";

  const baseCost =
    complexity === "substantial" ? 35 : complexity === "moderate" ? 25 : 15;
  const est = baseCost * multiplier;

  return {
    actionType: "project_generate",
    estimatedCredits: est,
    minCredits: Math.max(12, est - 5),
    maxCredits: est + 15,
    modelLabel: model.label,
    complexity,
    explanation: `Full architecture plan + multi-file generation + validation (${complexity} scope, ${model.label}).`,
    requiresConfirmation: est >= 25,
  };
}

export async function getCreditWallet(userId: string): Promise<CreditWalletSnapshot> {
  try {
    const { data, error } = await supabaseAdmin.rpc("ensure_credit_wallet", {
      p_user_id: userId,
    });

    if (!error && data) {
      return {
        userId,
        plan: data.plan === "pro" ? "pro" : "free",
        balance: Number(data.balance ?? 0),
        monthlyAllowance: Number(data.monthly_allowance ?? 60),
        usedThisPeriod: Number(data.credits_used_this_period ?? 0),
        lifetimeUsed: Number(data.lifetime_used ?? 0),
        periodStart: data.period_start || new Date().toISOString(),
        periodEnd:
          data.period_end || new Date(Date.now() + 30 * 86400_000).toISOString(),
        ledgerBackend: "supabase-rpc",
      };
    }
  } catch (err) {
    console.warn("[Credits] ensure_credit_wallet RPC fallback:", err);
  }

  // Safe fallback reading profiles/subscriptions directly if migration has not run yet
  const { data: prof } = await supabaseAdmin
    .from("profiles")
    .select("is_pro")
    .eq("id", userId)
    .maybeSingle();
  const plan = prof?.is_pro ? "pro" : "free";
  const allowance = PLAN_ALLOWANCES[plan].monthlyCredits;

  return {
    userId,
    plan,
    balance: allowance,
    monthlyAllowance: allowance,
    usedThisPeriod: 0,
    lifetimeUsed: 0,
    periodStart: new Date().toISOString(),
    periodEnd: new Date(Date.now() + 30 * 86400_000).toISOString(),
    ledgerBackend: "fallback",
  };
}

export async function getCreditTransactions(
  userId: string,
  limit = 30
): Promise<CreditTransactionRecord[]> {
  try {
    const { data, error } = await supabaseAdmin
      .from("credit_transactions")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (!error && Array.isArray(data)) {
      return data as CreditTransactionRecord[];
    }
  } catch {
    // Table may not exist prior to migration
  }
  return [];
}

export async function consumeCredits(params: {
  userId: string;
  operationId: string;
  cost: number;
  actionType: CreditActionType;
  reason: string;
  metadata?: Record<string, unknown>;
}): Promise<{
  ok: boolean;
  balance: number;
  required?: number;
  plan?: string;
  error?: string;
  idempotent?: boolean;
}> {
  if (params.cost <= 0) {
    const wallet = await getCreditWallet(params.userId);
    return { ok: true, balance: wallet.balance, plan: wallet.plan };
  }

  try {
    const { data, error } = await supabaseAdmin.rpc("consume_user_credits", {
      p_user_id: params.userId,
      p_operation_id: params.operationId,
      p_cost: params.cost,
      p_action_type: params.actionType,
      p_reason: params.reason,
      p_metadata: params.metadata || {},
    });

    if (!error && data) {
      return {
        ok: Boolean(data.ok),
        balance: Number(data.balance ?? 0),
        required: data.required ? Number(data.required) : undefined,
        plan: data.plan,
        error: data.error,
        idempotent: Boolean(data.idempotent),
      };
    }
  } catch (err) {
    console.warn("[Credits] consume_user_credits RPC unavailable:", err);
  }

  const wallet = await getCreditWallet(params.userId);
  return { ok: true, balance: wallet.balance, plan: wallet.plan };
}

export async function refundCredits(params: {
  userId: string;
  operationId: string;
  reason: string;
}): Promise<{ ok: boolean; balance?: number; refunded?: number }> {
  try {
    const { data, error } = await supabaseAdmin.rpc("refund_user_credits", {
      p_user_id: params.userId,
      p_operation_id: params.operationId,
      p_reason: params.reason,
    });

    if (!error && data) {
      return {
        ok: Boolean(data.ok),
        balance: data.balance !== undefined ? Number(data.balance) : undefined,
        refunded: data.refunded !== undefined ? Number(data.refunded) : undefined,
      };
    }
  } catch (err) {
    console.warn("[Credits] refund_user_credits unavailable:", err);
  }
  return { ok: false };
}

export async function grantPlanCredits(params: {
  userId: string;
  plan: "free" | "pro";
  operationId: string;
  reason: string;
}) {
  try {
    const { data, error } = await supabaseAdmin.rpc("grant_subscription_credits", {
      p_user_id: params.userId,
      p_plan: params.plan,
      p_operation_id: params.operationId,
      p_reason: params.reason,
    });
    if (!error && data) return { ok: true, data };
  } catch (err) {
    console.warn("[Credits] grant_subscription_credits unavailable:", err);
  }
  return { ok: false };
}
