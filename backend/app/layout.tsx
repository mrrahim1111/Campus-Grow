import type { Metadata } from "next";
import "./globals.css";

import AppShell from "@/components/AppShell";

export const metadata: Metadata = {
  title: "CampusGrow — Grow Beyond the Classroom.",
  description:
    "Your personal learning companion for your engineering journey.",
  icons: {
    icon: "/campusgrow-icon.png",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className="h-full antialiased font-sans"
      suppressHydrationWarning
    >
      <body
        className="min-h-full flex flex-col bg-[#F6FAF8] dark:bg-[#08111E] text-[#0F1E28] dark:text-slate-100 selection:bg-[#B9E4C9] dark:selection:bg-emerald-900 selection:text-[#0B7650] dark:selection:text-emerald-200"
        suppressHydrationWarning
      >
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
