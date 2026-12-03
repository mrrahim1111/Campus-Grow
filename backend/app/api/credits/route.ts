import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getCreditTransactions, getCreditWallet, PLAN_ALLOWANCES } from "@/lib/credits";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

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
