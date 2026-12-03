import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  CreditActionType,
  estimateOperationCost,
  getCreditWallet,
} from "@/lib/credits";

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const actionType = (body.actionType || "project_generate") as CreditActionType;

  const [wallet, estimate] = await Promise.all([
    getCreditWallet(user.id),
    Promise.resolve(
      estimateOperationCost({
        actionType,
        prompt: typeof body.prompt === "string" ? body.prompt : "",
        fileCount: typeof body.fileCount === "number" ? body.fileCount : 1,
        preferredModelId:
          typeof body.preferredModelId === "string" ? body.preferredModelId : undefined,
      })
    ),
  ]);

  return NextResponse.json({
    estimate,
    wallet: {
      balance: wallet.balance,
      plan: wallet.plan,
      monthlyAllowance: wallet.monthlyAllowance,
    },
    canAfford: wallet.balance >= estimate.estimatedCredits,
  });
}
