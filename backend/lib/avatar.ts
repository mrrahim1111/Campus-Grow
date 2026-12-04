// Avatar presets, personalized initials SVG generation, and file validation

export const AVATAR_PALETTES = [
  { id: "emerald", label: "Campus Mint", from: "#16865A", to: "#0B7650" },
  { id: "ocean", label: "Deep Ocean", from: "#0EA5E9", to: "#1D4ED8" },
  { id: "forest", label: "Aurora Teal", from: "#10B981", to: "#0284C7" },
  { id: "slate", label: "Midnight Navy", from: "#1E293B", to: "#0F766E" },
  { id: "indigo", label: "Cobalt Grid", from: "#4F46E5", to: "#0EA5E9" },
] as const;

export type AvatarPaletteId = (typeof AVATAR_PALETTES)[number]["id"];

export function getInitials(name?: string | null): string {
  const cleaned = (name || "").trim();
  if (!cleaned) return "CG";
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function buildGeneratedAvatarToken(paletteId: AvatarPaletteId = "emerald"): string {
  return `generated:${paletteId}`;
}

export function parseGeneratedAvatarPalette(value?: string | null) {
  if (!value || !value.startsWith("generated:")) {
    return AVATAR_PALETTES[0];
  }
  const id = value.slice("generated:".length);
  return AVATAR_PALETTES.find((p) => p.id === id) || AVATAR_PALETTES[0];
}

export function validateAvatarFile(file: File): string | null {
  const allowed = ["image/jpeg", "image/png", "image/webp"];
  if (!allowed.includes(file.type)) {
    return "Please select a JPG, PNG, or WEBP image.";
  }
  if (file.size > 2 * 1024 * 1024) {
    return "Profile picture must be 2 MB or smaller.";
  }
  return null;
}

export function resolveAvatarDisplayUrl(avatarUrl?: string | null): string | null {
  if (!avatarUrl) return null;
  if (avatarUrl.startsWith("storage:")) {
    return "/api/profile/avatar";
  }
  return avatarUrl;
}
