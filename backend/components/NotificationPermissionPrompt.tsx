"use client";

import { useState } from "react";
import BrandLogo from "@/components/BrandLogo";
import { BRAND_TAGLINE } from "@/lib/branding";
import {
  isBrowserNotificationSupported,
  registerRemindersServiceWorker,
} from "@/lib/reminders";

interface NotificationPermissionPromptProps {
  onComplete: () => void;
}

export default function NotificationPermissionPrompt({
  onComplete,
}: NotificationPermissionPromptProps) {
  const [busy, setBusy] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const persistChoice = async (
    permissionState: "granted" | "denied" | "later",
    enableBrowserPush: boolean
  ) => {
    try {
      await fetch("/api/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          permissionState,
          browserPushEnabled: enableBrowserPush,
        }),
      });
    } catch {
      // Non-fatal
    }
  };

  const handleEnable = async () => {
    setBusy(true);
    setStatusNote(null);

    if (!isBrowserNotificationSupported()) {
      await persistChoice("later", false);
      setStatusNote(
        "Your browser does not support desktop notifications. In-app study reminders are enabled."
      );
      setTimeout(onComplete, 900);
      return;
    }

    try {
      const result = await Notification.requestPermission();
      if (result === "granted") {
        await registerRemindersServiceWorker();
        await persistChoice("granted", true);
        onComplete();
      } else {
        await persistChoice("denied", false);
        setStatusNote(
          "Browser permission was declined. You can still manage in-app reminders anytime in Settings."
        );
        setTimeout(onComplete, 1100);
      }
    } catch {
      await persistChoice("later", false);
      onComplete();
    } finally {
      setBusy(false);
    }
  };

  const handleMaybeLater = async () => {
    setBusy(true);
    await persistChoice("later", false);
    setBusy(false);
    onComplete();
  };

  return (
    <div className="w-full max-w-md rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0F1B2E] p-7 shadow-lg text-[#0F1E28] dark:text-white space-y-6">
      <div className="flex justify-center">
        <BrandLogo subtitle={BRAND_TAGLINE} />
      </div>

      <div className="text-center space-y-2.5">
        <div className="mx-auto h-12 w-12 rounded-2xl bg-emerald-50 dark:bg-[#13C995]/15 border border-emerald-200 dark:border-[#13C995]/30 flex items-center justify-center text-[#16865A] dark:text-[#13C995]">
          <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
            />
          </svg>
        </div>

        <h2 className="text-xl font-bold tracking-tight">Build a better learning routine.</h2>
        <p className="text-sm text-[#4B6370] dark:text-slate-400 leading-relaxed">
          Allow CampusGrow to remind you when it&apos;s time to study, notify you about important
          learning updates and help you stay consistent.
        </p>
      </div>

      {statusNote && (
        <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 px-3.5 py-2.5 text-xs text-[#4B6370] dark:text-slate-300 text-center">
          {statusNote}
        </div>
      )}

      <div className="space-y-2.5">
        <button
          type="button"
          onClick={handleEnable}
          disabled={busy}
          className="w-full rounded-xl bg-[#16865A] hover:bg-[#0B7650] dark:bg-[#13C995] dark:hover:bg-[#10B981] text-white dark:text-[#08111E] py-3 text-sm font-semibold transition cursor-pointer disabled:opacity-60"
        >
          {busy ? "Configuring..." : "Enable Notifications"}
        </button>
        <button
          type="button"
          onClick={handleMaybeLater}
          disabled={busy}
          className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 hover:bg-slate-50 dark:hover:bg-white/10 py-2.5 text-xs font-semibold text-[#4B6370] dark:text-slate-300 transition cursor-pointer"
        >
          Maybe Later
        </button>
      </div>
    </div>
  );
}
