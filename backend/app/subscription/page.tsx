"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AmbientBackground from "@/components/AmbientBackground";
import CGPointsIcon from "@/components/CGPointsIcon";
import { useSupabaseUser } from "@/hooks/useSupabaseUser";

interface WalletSnapshot {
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

interface TransactionItem {
  id: string;
  operation_id: string;
  action_type: string;
  credits_delta: number;
  balance_after: number;
  status: string;
  reason: string;
  created_at: string;
}

export default function SubscriptionDashboardPage() {
  const { user, loading: authLoading, refetch } = useSupabaseUser();
  const [wallet, setWallet] = useState<WalletSnapshot | null>(null);
  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [upgradeLoading, setUpgradeLoading] = useState(false);
  const [billingCycle, setBillingCycle] = useState<"monthly" | "annual">("monthly");
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const fetchCredits = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/credits", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setWallet(data.wallet);
        setTransactions(data.transactions || []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading && user) {
      fetchCredits();
    } else if (!authLoading && !user) {
      setLoading(false);
    }
  }, [authLoading, user]);

  const handleSandboxUpgrade = async () => {
    setUpgradeLoading(true);
    setNotice(null);
    try {
      const res = await fetch("/api/subscription/free-upgrade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ billingCycle }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({
          type: "error",
          text:
            data.error ||
            "Live billing checkout requires Razorpay merchant credentials in environment config.",
        });
      } else {
        setNotice({
          type: "success",
          text: data.message || "Pro plan and 600 monthly credits activated!",
        });
        await fetchCredits();
        await refetch?.();
        window.dispatchEvent(new Event("campusgrow_subscription_updated"));
      }
    } catch {
      setNotice({ type: "error", text: "Network error while contacting subscription server." });
    } finally {
      setUpgradeLoading(false);
    }
  };

  const allowance = wallet?.monthlyAllowance || 60;
  const balance = wallet?.balance ?? 60;
  const used = wallet?.usedThisPeriod ?? 0;
  const pctRemaining = Math.min(100, Math.max(0, Math.round((balance / Math.max(1, allowance)) * 100)));
  const renewalDate = wallet?.periodEnd
    ? new Date(wallet.periodEnd).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "Next 30-day cycle";

  return (
    <AmbientBackground intensity="dashboard">
      <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto w-full space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#B9E4C9]/50 dark:border-white/10 pb-5">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-[#0B7650] dark:text-emerald-300 border border-[#B9E4C9] dark:border-emerald-700/40">
              <CGPointsIcon className="w-3.5 h-3.5" />
              <span>CG Points &amp; Subscription Ledger</span>
            </span>
            <h1 className="text-2xl sm:text-3xl font-black text-[#102B24] dark:text-white mt-2 tracking-tight">
              CG Points &amp; Plan Management
            </h1>
            <p className="text-xs sm:text-sm text-[#557267] dark:text-slate-400 mt-1">
              Shared atomic CG Points balance powering your AI Mentor and Project Hub Autonomous IDE Agent.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/project-hub"
              className="px-4 py-2 rounded-xl text-xs font-bold bg-white dark:bg-slate-900 border border-[#B9E4C9] dark:border-white/15 text-[#102B24] dark:text-white hover:bg-[#E8F5E9] dark:hover:bg-slate-800 transition"
            >
              🚀 Open Project Hub
            </Link>
            <Link
              href="/mentor"
              className="px-4 py-2 rounded-xl text-xs font-bold bg-[#16865A] hover:bg-[#0B7650] text-white transition"
            >
              🧠 Ask AI Mentor
            </Link>
          </div>
        </div>

        {notice && (
          <div
            role="status"
            className={`p-4 rounded-2xl border text-xs sm:text-sm font-semibold flex items-center justify-between ${
              notice.type === "success"
                ? "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200"
                : "bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200"
            }`}
          >
            <span>{notice.text}</span>
            <button onClick={() => setNotice(null)} className="text-xs font-bold ml-4 cursor-pointer">
              ✕
            </button>
          </div>
        )}

        {/* Top Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Plan Status */}
          <div className="rounded-3xl bg-white/90 dark:bg-slate-900/80 border border-[#B9E4C9]/70 dark:border-white/10 p-6 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#557267] dark:text-slate-400">
                Current Plan
              </span>
              <span
                className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full ${
                  wallet?.plan === "pro"
                    ? "bg-amber-100 text-amber-900 border border-amber-300"
                    : "bg-emerald-100 text-[#0B7650] border border-[#B9E4C9]"
                }`}
              >
                {wallet?.plan === "pro" ? "PRO ACTIVE" : "FREE STARTER"}
              </span>
            </div>
            <p className="text-2xl font-black text-[#102B24] dark:text-white">
              {wallet?.plan === "pro" ? "CampusGrow Pro" : "Free Starter Tier"}
            </p>
            <p className="text-xs text-[#557267] dark:text-slate-400">
              Renewal / Reset Date: <strong className="text-[#102B24] dark:text-white">{renewalDate}</strong>
            </p>
          </div>

          {/* Available CG Points */}
          <div className="rounded-3xl bg-white/90 dark:bg-slate-900/80 border border-[#B9E4C9]/70 dark:border-white/10 p-6 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#557267] dark:text-slate-400 inline-flex items-center gap-1.5">
                <CGPointsIcon className="w-3.5 h-3.5" />
                <span>Available CG Points</span>
              </span>
              <span className="text-xs font-black text-[#16865A]">{pctRemaining}% Left</span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-black font-mono text-[#102B24] dark:text-white">
                {loading ? "..." : balance}
              </span>
              <span className="text-xs text-[#557267] dark:text-slate-400">/ {allowance} CG Points</span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#16865A] to-[#55C8FF] transition-all duration-500"
                style={{ width: `${pctRemaining}%` }}
              />
            </div>
          </div>

          {/* CG Points Used */}
          <div className="rounded-3xl bg-white/90 dark:bg-slate-900/80 border border-[#B9E4C9]/70 dark:border-white/10 p-6 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#557267] dark:text-slate-400">
                CG Points Usage
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[#557267] dark:text-slate-300">
                Atomic Server Ledger
              </span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-black font-mono text-[#102B24] dark:text-white">
                {loading ? "..." : used}
              </span>
              <span className="text-xs text-[#557267] dark:text-slate-400">CG Points used this cycle</span>
            </div>
            <p className="text-xs text-[#557267] dark:text-slate-400">
              Lifetime total: <strong className="text-[#102B24] dark:text-white">{wallet?.lifetimeUsed ?? 0}</strong> CG Points
            </p>
          </div>
        </div>

        {/* Plans Comparison & Transparent Cost Matrix */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Upgrade Card */}
          <div className="rounded-3xl bg-white/95 dark:bg-slate-900/90 border border-[#B9E4C9]/80 dark:border-white/10 p-6 space-y-5 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-[#102B24] dark:text-white">
                  CampusGrow Pro Allocation
                </h2>
                <p className="text-xs text-[#557267] dark:text-slate-400 mt-0.5">
                  Built to cover ~3 substantial full-stack AI IDE projects + debugging cycles + extensive AI Mentor usage per month.
                </p>
              </div>
              <div className="flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 text-xs font-bold shrink-0">
                <button
                  type="button"
                  onClick={() => setBillingCycle("monthly")}
                  className={`px-3 py-1 rounded-lg cursor-pointer transition ${
                    billingCycle === "monthly"
                      ? "bg-[#16865A] text-white"
                      : "text-[#557267] dark:text-slate-400"
                  }`}
                >
                  ₹129/mo
                </button>
                <button
                  type="button"
                  onClick={() => setBillingCycle("annual")}
                  className={`px-3 py-1 rounded-lg cursor-pointer transition ${
                    billingCycle === "annual"
                      ? "bg-[#16865A] text-white"
                      : "text-[#557267] dark:text-slate-400"
                  }`}
                >
                  ₹999/yr
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-white/10 space-y-2">
                <p className="font-black text-[#557267] dark:text-slate-300 uppercase">Free Tier</p>
                <p className="text-xl font-black text-[#102B24] dark:text-white">60 CG Points / mo</p>
                <ul className="space-y-1 text-[#557267] dark:text-slate-400">
                  <li>✓ Complete Learning Hub Access</li>
                  <li>✓ Starter AI Mentor conversations</li>
                  <li>✓ Try Project Hub scaffolding</li>
                </ul>
              </div>
              <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border-2 border-[#16865A] space-y-2">
                <p className="font-black text-[#0B7650] dark:text-emerald-300 uppercase">Pro Tier</p>
                <p className="text-xl font-black text-[#102B24] dark:text-white">600 CG Points / mo</p>
                <ul className="space-y-1 text-[#102B24] dark:text-slate-200">
                  <li>✓ ~3 full-stack AI IDE builds / mo</li>
                  <li>✓ Multi-step debug &amp; edit loops</li>
                  <li>✓ Priority reasoning models + refunds</li>
                </ul>
              </div>
            </div>

            {wallet?.plan !== "pro" ? (
              <button
                type="button"
                onClick={handleSandboxUpgrade}
                disabled={upgradeLoading}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#16865A] to-[#0B7650] hover:brightness-110 text-white text-xs sm:text-sm font-black shadow-md transition cursor-pointer disabled:opacity-50"
              >
                {upgradeLoading
                  ? "Verifying Server Allocation..."
                  : `Get More CG Points — Pro (${billingCycle === "monthly" ? "₹129/mo" : "₹999/yr"}) →`}
              </button>
            ) : (
              <div className="p-3.5 rounded-2xl bg-emerald-100/80 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-700 text-xs font-bold text-emerald-900 dark:text-emerald-200 text-center">
                ✓ CampusGrow Pro is active on your account (600 monthly CG Points).
              </div>
            )}
          </div>

          {/* Transparent CG Points Pricing Table */}
          <div className="rounded-3xl bg-white/95 dark:bg-slate-900/90 border border-[#B9E4C9]/80 dark:border-white/10 p-6 space-y-4 shadow-xs">
            <h2 className="text-lg font-black text-[#102B24] dark:text-white">
              Transparent CG Points Accounting
            </h2>
            <p className="text-xs text-[#557267] dark:text-slate-400">
              Every operation uses an idempotency key so retries never double-charge. Failed model runs are automatically refunded.
            </p>
            <div className="divide-y divide-slate-100 dark:divide-white/10 text-xs">
              {[
                { op: "AI Mentor Message", cost: "1–2 CG Points", note: "Depends on prompt length & model tier" },
                { op: "Project Architecture Plan", cost: "5 CG Points", note: "Requirements analysis & file structure" },
                { op: "Full Multi-File Project Build", cost: "15–35 CG Points", note: "Scaled to app complexity & verification" },
                { op: "Targeted Follow-Up Edit", cost: "8–10 CG Points", note: "Reads existing files & applies diffs" },
                { op: "Autonomous Debug & Fix Loop", cost: "6 CG Points", note: "Diagnoses build/test errors & patches" },
              ].map((row) => (
                <div key={row.op} className="py-2.5 flex items-center justify-between gap-4">
                  <div>
                    <p className="font-bold text-[#102B24] dark:text-white">{row.op}</p>
                    <p className="text-[11px] text-[#557267] dark:text-slate-400">{row.note}</p>
                  </div>
                  <span className="font-mono font-black text-[#16865A] dark:text-emerald-400 shrink-0">
                    {row.cost}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* CG Points Usage History Ledger */}
        <div className="rounded-3xl bg-white/95 dark:bg-slate-900/90 border border-[#B9E4C9]/80 dark:border-white/10 p-6 space-y-4 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-black text-[#102B24] dark:text-white">CG Points Usage History</h2>
            <button
              type="button"
              onClick={fetchCredits}
              className="text-xs font-bold text-[#16865A] hover:underline cursor-pointer"
            >
              ↻ Refresh Ledger
            </button>
          </div>

          {transactions.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#557267] dark:text-slate-400">
              No CG Points transactions recorded yet. Ask the AI Mentor or generate a project in Project Hub to see live usage entries here.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-white/10 text-[11px] uppercase text-[#557267] dark:text-slate-400">
                    <th className="py-2.5 pr-4">Date</th>
                    <th className="py-2.5 pr-4">Action</th>
                    <th className="py-2.5 pr-4">Reason</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 pr-4 text-right">Delta</th>
                    <th className="py-2.5 text-right">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                  {transactions.map((tx) => (
                    <tr key={tx.id}>
                      <td className="py-2.5 pr-4 text-[#557267] dark:text-slate-400 whitespace-nowrap">
                        {new Date(tx.created_at).toLocaleString()}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-[11px] font-bold text-[#102B24] dark:text-slate-200">
                        {tx.action_type}
                      </td>
                      <td className="py-2.5 pr-4 text-[#102B24] dark:text-slate-200">{tx.reason}</td>
                      <td className="py-2.5 pr-4">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            tx.status === "refunded"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-emerald-100 text-emerald-800"
                          }`}
                        >
                          {tx.status}
                        </span>
                      </td>
                      <td
                        className={`py-2.5 pr-4 text-right font-mono font-bold ${
                          tx.credits_delta >= 0 ? "text-emerald-600" : "text-rose-600"
                        }`}
                      >
                        {tx.credits_delta >= 0 ? `+${tx.credits_delta}` : tx.credits_delta}
                      </td>
                      <td className="py-2.5 text-right font-mono font-bold text-[#102B24] dark:text-white">
                        {tx.balance_after}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AmbientBackground>
  );
}
