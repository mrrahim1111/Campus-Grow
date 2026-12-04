"use client";
// components/UpgradeButton.tsx
// Navigates authenticated students to the Subscription & Credits dashboard
import Link from "next/link";

interface UpgradeButtonProps {
  className?: string;
  children?: React.ReactNode;
}

export default function UpgradeButton({
  className = "",
  children,
}: UpgradeButtonProps) {
  return (
    <Link
      href="/subscription"
      className={`${className} inline-flex items-center justify-center`}
    >
      {children ?? "Upgrade & CG Points"}
    </Link>
  );
}
