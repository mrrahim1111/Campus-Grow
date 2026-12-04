"use client";

import { useState } from "react";
import {
  getInitials,
  parseGeneratedAvatarPalette,
  resolveAvatarDisplayUrl,
} from "@/lib/avatar";

interface StudentAvatarProps {
  name?: string | null;
  avatarUrl?: string | null;
  avatarType?: string | null;
  sizeClass?: string;
  textClass?: string;
  className?: string;
}

export default function StudentAvatar({
  name,
  avatarUrl,
  avatarType,
  sizeClass = "h-9 w-9",
  textClass = "text-xs",
  className = "",
}: StudentAvatarProps) {
  const [imgError, setImgError] = useState(false);

  const initials = getInitials(name);
  const resolvedUrl =
    avatarType === "generated" || avatarUrl?.startsWith("generated:")
      ? null
      : resolveAvatarDisplayUrl(avatarUrl);
  const palette = parseGeneratedAvatarPalette(avatarUrl);

  if (resolvedUrl && !imgError) {
    return (
      <div
        className={`relative overflow-hidden rounded-full border border-emerald-500/25 bg-slate-100 dark:bg-slate-800 shrink-0 ${sizeClass} ${className}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={resolvedUrl}
          alt={name || "Student avatar"}
          onError={() => setImgError(true)}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`rounded-full flex items-center justify-center font-bold text-white shrink-0 select-none border border-white/20 shadow-xs ${sizeClass} ${textClass} ${className}`}
      style={{
        background: `linear-gradient(135deg, ${palette.from}, ${palette.to})`,
      }}
      aria-label={name ? `${name} avatar` : "Student avatar"}
    >
      {initials}
    </div>
  );
}
