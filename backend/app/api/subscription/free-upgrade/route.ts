import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { grantPlanCredits } from "@/lib/credits";

export async function POST(request: NextRequest) {
  const isDevSandboxAllowed =
    process.env.NODE_ENV !== "production" ||
    process.env.ENABLE_DEV_FREE_UPGRADE === "true";

  if (!isDevSandboxAllowed) {
    return NextResponse.json(
      {
        error:
          "Direct unverified upgrades are disabled in production. Complete payment via verified checkout.",
      },
      { status: 403 }
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: "You must be logged in to activate a sandbox plan." },
      { status: 401 }
    );
  }

  const body = await request.json().catch(() => ({}));
  const billingCycle = body.billingCycle === "annual" ? "annual" : "monthly";
  const periodDays = billingCycle === "annual" ? 365 : 30;
  const periodEnd = new Date(Date.now() + periodDays * 86400_000).toISOString();

  await supabaseAdmin
    .from("profiles")
    .update({ is_pro: true, updated_at: new Date().toISOString() })
    .eq("id", user.id);

  await supabaseAdmin.from("subscriptions").upsert(
    {
      user_id: user.id,
      plan: "pro",
      status: "active",
      billing_cycle: billingCycle,
      current_period_start: new Date().toISOString(),
      current_period_end: periodEnd,
      cancel_at_period_end: false,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" }
  );

  const opId = `dev_upgrade:${user.id}:${Math.floor(Date.now() / 60000)}`;
  const grantResult = await grantPlanCredits({
    userId: user.id,
    plan: "pro",
    operationId: opId,
    reason: `Dev/Sandbox Pro plan activation (${billingCycle})`,
  });

  return NextResponse.json({
    success: true,
    isPro: true,
    billingCycle,
    creditsGranted: 600,
    grantResult,
    message: "Pro sandbox plan & 600 monthly AI credits activated on server.",
  });
}
