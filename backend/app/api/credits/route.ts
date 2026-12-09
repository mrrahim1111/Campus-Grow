import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/supabase/auth";
import { getCreditTransactions, getCreditWallet, PLAN_ALLOWANCES } from "@/lib/credits";

export async function GET(req: NextRequest) {
  const { user } = await getAuthenticatedUser(req);

  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const [wallet, transactions] = await Promise.all([
    getCreditWallet(user.id),
    getCreditTransactions(user.id, 40),
  ]);

  return NextResponse.json({
    wallet,
    transactions,
    plans: PLAN_ALLOWANCES,
  });
}
