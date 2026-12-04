"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import BrandLogo from "@/components/BrandLogo";
import StudentAvatar from "@/components/StudentAvatar";
import NotificationPermissionPrompt from "@/components/NotificationPermissionPrompt";
import {
  ENGINEERING_YEARS,
  ENGINEERING_BRANCHES,
  COLLEGE_SUGGESTIONS,
  validateDateOfBirth,
  validateOptionalLinkedIn,
  validateOptionalGitHub,
} from "@/lib/profileValidation";
import {
  AVATAR_PALETTES,
  AvatarPaletteId,
  buildGeneratedAvatarToken,
  validateAvatarFile,
} from "@/lib/avatar";
import { BRAND_TAGLINE } from "@/lib/branding";

function CompleteProfileInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get("next") || "/dashboard";
  const supabase = createClient();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [step, setStep] = useState<"profile" | "notifications">("profile");

  const [userId, setUserId] = useState<string | null>(null);
  const [providerName, setProviderName] = useState<string>("email");
  const [providerAvatarUrl, setProviderAvatarUrl] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [dob, setDob] = useState("");
  const [year, setYear] = useState("1st Year");
  const [branchOption, setBranchOption] = useState("CSE");
  const [customBranch, setCustomBranch] = useState("");
  const [collegeName, setCollegeName] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [githubUrl, setGithubUrl] = useState("");
  const [bio, setBio] = useState("");

  const [avatarChoice, setAvatarChoice] = useState<"provider" | "generated" | "upload">("generated");
  const [avatarPalette, setAvatarPalette] = useState<AvatarPaletteId>("emerald");
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);

  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    supabase.auth
      .getUser()
      .then(async ({ data: { user } }) => {
        if (!user) {
          router.replace("/login");
          return;
        }
        setUserId(user.id);
        const prov = (user.app_metadata?.provider as string) || "email";
        setProviderName(prov);

        const metaAvatar =
          user.user_metadata?.avatar_url || user.user_metadata?.picture || null;
        if (metaAvatar) {
          setProviderAvatarUrl(metaAvatar);
          setAvatarChoice("provider");
        }

        const { data: prof } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", user.id)
          .maybeSingle();

        const preName =
          prof?.name ||
          user.user_metadata?.name ||
          user.user_metadata?.full_name ||
          user.user_metadata?.user_name ||
          "";
        setName(preName);
        setEmail(prof?.email || user.email || "");
        if (prof?.date_of_birth) setDob(prof.date_of_birth);
        if (prof?.year) setYear(prof.year);
        if (prof?.branch) {
          const matched = ENGINEERING_BRANCHES.some((b) => b.code === prof.branch);
          if (matched) {
            setBranchOption(prof.branch);
          } else {
            setBranchOption("OTHER");
            setCustomBranch(prof.branch);
          }
        }
        if (prof?.college_name) setCollegeName(prof.college_name);
        if (prof?.linkedin_url) setLinkedinUrl(prof.linkedin_url);

        const ghHandle =
          user.user_metadata?.user_name || user.user_metadata?.preferred_username;
        setGithubUrl(
          prof?.github_url ||
            (prov === "github" && ghHandle ? `https://github.com/${ghHandle}` : "")
        );
        if (prof?.bio) setBio(prof.bio);

        setLoading(false);
      })
      .catch(() => {
        router.replace("/login");
      });
  }, [router, supabase]);

  const effectiveBranch =
    branchOption === "OTHER" ? customBranch.trim().toUpperCase() : branchOption;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const err = validateAvatarFile(f);
    if (err) {
      setErrorMessage(err);
      return;
    }
    setErrorMessage("");
    setAvatarFile(f);
    setAvatarChoice("upload");
    setAvatarPreview(URL.createObjectURL(f));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");

    if (!userId) return;
    if (name.trim().length < 2) {
      setErrorMessage("Please enter your full name.");
      return;
    }
    const dobErr = validateDateOfBirth(dob);
    if (dobErr) {
      setErrorMessage(dobErr);
      return;
    }
    if (!effectiveBranch) {
      setErrorMessage("Please select or enter your engineering branch.");
      return;
    }
    if (collegeName.trim().length < 2) {
      setErrorMessage("Please enter your college name.");
      return;
    }
    const liErr = validateOptionalLinkedIn(linkedinUrl);
    if (liErr) {
      setErrorMessage(liErr);
      return;
    }
    const ghErr = validateOptionalGitHub(githubUrl);
    if (ghErr) {
      setErrorMessage(ghErr);
      return;
    }

    setSaving(true);
    try {
      let avatarUrlToSave = buildGeneratedAvatarToken(avatarPalette);
      let avatarTypeToSave: "uploaded" | "generated" | "google" | "github" = "generated";

      if (avatarChoice === "provider" && providerAvatarUrl) {
        avatarUrlToSave = providerAvatarUrl;
        avatarTypeToSave = providerName === "github" ? "github" : "google";
      } else if (avatarChoice === "upload" && avatarFile) {
        const fd = new FormData();
        fd.append("file", avatarFile);
        const res = await fetch("/api/profile/avatar", { method: "POST", body: fd });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Avatar upload failed");
        }
        avatarUrlToSave = data.avatarUrl;
        avatarTypeToSave = "uploaded";
      }

      const { error } = await supabase
        .from("profiles")
        .update({
          name: name.trim(),
          date_of_birth: dob,
          year,
          branch: effectiveBranch,
          college_name: collegeName.trim(),
          linkedin_url: linkedinUrl.trim() || null,
          github_url: githubUrl.trim() || null,
          bio: bio.trim() || null,
          avatar_url: avatarUrlToSave,
          avatar_type: avatarTypeToSave,
          profile_completed: true,
        })
        .eq("id", userId);

      if (error) throw error;

      localStorage.setItem(
        "studentData",
        JSON.stringify({
          name: name.trim(),
          branch: effectiveBranch,
          year,
          college: collegeName.trim(),
          dob,
          linkedin: linkedinUrl.trim(),
          github: githubUrl.trim(),
          bio: bio.trim(),
          goal: "placement",
          knowledgeLevel: "Beginner",
        })
      );

      setStep("notifications");
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : "Could not save your profile. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6FAF8] text-sm text-[#4B6370]">
        Loading your profile...
      </div>
    );
  }

  if (step === "notifications") {
    return (
      <div className="min-h-screen bg-[#F6FAF8] flex flex-col justify-center items-center px-4 py-12">
        <NotificationPermissionPrompt
          onComplete={() => {
            router.replace(nextUrl);
            router.refresh();
          }}
        />
      </div>
    );
  }

  const activePreviewUrl =
    avatarChoice === "upload" && avatarPreview
      ? avatarPreview
      : avatarChoice === "provider" && providerAvatarUrl
      ? providerAvatarUrl
      : buildGeneratedAvatarToken(avatarPalette);

  return (
    <div className="min-h-screen bg-[#F6FAF8] text-[#0F1E28] py-16 px-4 sm:px-6 lg:px-8">
      <header className="fixed top-0 left-0 w-full z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur-md px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between">
        <BrandLogo subtitle={BRAND_TAGLINE} href="/dashboard" />
      </header>

      <div className="mx-auto max-w-2xl mt-8">
        <div className="mb-6">
          <p className="text-xs font-bold uppercase tracking-wider text-[#16865A]">
            Complete Student Profile
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight">
            Finish setting up your CampusGrow identity
          </h1>
          <p className="mt-1 text-sm text-[#4B6370]">
            We prefilled verified details from {providerName === "google" ? "Google" : providerName === "github" ? "GitHub" : "your account"}. Please confirm your academic details and date of birth.
          </p>
        </div>

        <form
          onSubmit={handleSave}
          className="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-sm space-y-6"
        >
          {errorMessage && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
              {errorMessage}
            </div>
          )}

          {/* Avatar Selection */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 rounded-xl bg-slate-50/80 border border-slate-200/70">
            <StudentAvatar
              name={name || "CG"}
              avatarUrl={activePreviewUrl}
              avatarType={avatarChoice === "generated" ? "generated" : "uploaded"}
              sizeClass="h-16 w-16"
              textClass="text-lg"
            />
            <div className="flex-1 space-y-2">
              <div className="flex flex-wrap gap-2">
                {providerAvatarUrl && (
                  <button
                    type="button"
                    onClick={() => setAvatarChoice("provider")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                      avatarChoice === "provider"
                        ? "bg-[#16865A] text-white border-[#16865A]"
                        : "bg-white border-slate-200 text-[#0F1E28]"
                    }`}
                  >
                    Use {providerName === "github" ? "GitHub" : "Google"} Photo
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setAvatarChoice("generated")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                    avatarChoice === "generated"
                      ? "bg-[#16865A] text-white border-[#16865A]"
                      : "bg-white border-slate-200 text-[#0F1E28]"
                  }`}
                >
                  Generated Avatar
                </button>
                <label className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-[#0F1E28] hover:border-[#16865A] cursor-pointer">
                  Upload Photo
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
              </div>
              {avatarChoice === "generated" && (
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-500">Palette:</span>
                  {AVATAR_PALETTES.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setAvatarPalette(p.id)}
                      className={`h-5 w-5 rounded-full cursor-pointer border-2 ${
                        avatarPalette === p.id ? "border-[#0F1E28] scale-110" : "border-white"
                      }`}
                      style={{ background: `linear-gradient(135deg, ${p.from}, ${p.to})` }}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Full Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-[#16865A]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Verified Email</label>
              <input
                type="email"
                disabled
                value={email}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                Date of Birth <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                required
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-[#16865A]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                Current Year of Study <span className="text-rose-500">*</span>
              </label>
              <select
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm bg-white outline-none focus:border-[#16865A]"
              >
                {ENGINEERING_YEARS.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                Engineering Branch <span className="text-rose-500">*</span>
              </label>
              <select
                value={branchOption}
                onChange={(e) => setBranchOption(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm bg-white outline-none focus:border-[#16865A]"
              >
                {ENGINEERING_BRANCHES.map((b) => (
                  <option key={b.code} value={b.code}>
                    {b.label}
                  </option>
                ))}
                <option value="OTHER">Other Branch</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                College Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                list="oauth-college-suggestions"
                value={collegeName}
                onChange={(e) => setCollegeName(e.target.value)}
                placeholder="Enter your college name"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-[#16865A]"
              />
              <datalist id="oauth-college-suggestions">
                {COLLEGE_SUGGESTIONS.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
          </div>

          {branchOption === "OTHER" && (
            <div>
              <label className="block text-xs font-semibold mb-1">
                Enter Your Branch <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={customBranch}
                onChange={(e) => setCustomBranch(e.target.value)}
                placeholder="e.g., ECE, Mechanical"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-[#16865A]"
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">
                LinkedIn Profile URL (Optional)
              </label>
              <input
                type="url"
                value={linkedinUrl}
                onChange={(e) => setLinkedinUrl(e.target.value)}
                placeholder="https://linkedin.com/in/username"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-[#16865A]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                GitHub Profile URL (Optional)
              </label>
              <input
                type="url"
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                placeholder="https://github.com/username"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-[#16865A]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Short Bio (Optional)</label>
            <textarea
              rows={2}
              maxLength={300}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tell us about your engineering goals..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-[#16865A]"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-[#16865A] hover:bg-[#0B7650] py-3 text-sm font-semibold text-white transition cursor-pointer disabled:opacity-60"
          >
            {saving ? "Saving Profile..." : "Save & Continue →"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function CompleteProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#F6FAF8] text-sm text-[#4B6370]">
          Loading...
        </div>
      }
    >
      <CompleteProfileInner />
    </Suspense>
  );
}
