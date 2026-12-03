import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { grantPlanCredits } from "@/lib/credits";

export const runtime = "nodejs";

function verifyRazorpayWebhookSignature(
  rawBody: string,
  signature: string,
  secret: string
): boolean {
  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function POST(req: NextRequest) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "Razorpay webhook secret is not configured." },
      { status: 503 }
    );
  }

  const signature = req.headers.get("x-razorpay-signature");
  if (!signature) {
    return NextResponse.json(
      { error: "Missing x-razorpay-signature header." },
      { status: 400 }
    );
  }

  const rawBody = await req.text();
  if (!verifyRazorpayWebhookSignature(rawBody, signature, secret)) {
    return NextResponse.json(
      { error: "Invalid Razorpay webhook signature." },
      { status: 401 }
    );
  }

  let event: {
    event?: string;
    payload?: {
      subscription?: {
        entity?: {
          id?: string;
          status?: string;
          notes?: { user_id?: string };
          current_end?: number;
        };
      };
      payment?: {
        entity?: {
          id?: string;
          notes?: { user_id?: string };
        };
      };
    };
  };

  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const eventName = event.event || "";
  const subEntity = event.payload?.subscription?.entity;
  const payEntity = event.payload?.payment?.entity;
  const userId = subEntity?.notes?.user_id || payEntity?.notes?.user_id;

  if (!userId) {
    return NextResponse.json({ received: true, ignored: "missing_user_id_note" });
  }

  if (
    eventName === "subscription.activated" ||
    eventName === "subscription.charged" ||
    eventName === "payment.captured"
  ) {
    const periodEnd = subEntity?.current_end
      ? new Date(subEntity.current_end * 1000).toISOString()
      : new Date(Date.now() + 30 * 86400_000).toISOString();

    await supabaseAdmin
      .from("profiles")
      .update({ is_pro: true, updated_at: new Date().toISOString() })
      .eq("id", userId);

    await supabaseAdmin.from("subscriptions").upsert(
      {
        user_id: userId,
        razorpay_subscription_id: subEntity?.id || null,
        razorpay_payment_id: payEntity?.id || null,
        plan: "pro",
        status: "active",
        current_period_start: new Date().toISOString(),
        current_period_end: periodEnd,
        cancel_at_period_end: false,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" }
    );

    const opId = `rzp:${eventName}:${subEntity?.id || payEntity?.id || Date.now()}`;
    await grantPlanCredits({
      userId,
      plan: "pro",
      operationId: opId,
      reason: `Verified Razorpay ${eventName} credit allocation`,
    });
  } else if (
    eventName === "subscription.cancelled" ||
    eventName === "subscription.halted"
  ) {
    await supabaseAdmin
      .from("profiles")
      .update({ is_pro: false, updated_at: new Date().toISOString() })
      .eq("id", userId);

    await supabaseAdmin
      .from("subscriptions")
      .update({ status: "canceled", updated_at: new Date().toISOString() })
      .eq("user_id", userId);
  }

  return NextResponse.json({ received: true, event: eventName });
}
