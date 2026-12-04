"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import BrandLogo from "@/components/BrandLogo";
import StudentAvatar from "@/components/StudentAvatar";
import NotificationPermissionPrompt from "@/components/NotificationPermissionPrompt";
import {
  ENGINEERING_YEARS,
  ENGINEERING_BRANCHES,
  COLLEGE_SUGGESTIONS,
  isValidEmail,
  validateDateOfBirth,
  validatePasswordStrength,
  getPasswordStrengthScore,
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

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTarget = searchParams.get("redirect") ?? "/dashboard";
  const errorParam = searchParams.get("error");
  const sessionParam = searchParams.get("session");

  const supabase = createClient();

  const initialMode =
    searchParams.get("mode") === "signup" || searchParams.get("mode") === "register"
      ? "register"
      : "login";
  const [mode, setMode] = useState<"login" | "register">(initialMode);

  useEffect(() => {
    const requestedMode = searchParams.get("mode");
    if (requestedMode === "signup" || requestedMode === "register") {
      setMode("register");
    } else if (requestedMode === "login") {
      setMode("login");
    }
  }, [searchParams]);

  // Login & shared auth fields
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Extended Manual Registration Fields
  const [name, setName] = useState("");
  const [dob, setDob] = useState("");
  const [year, setYear] = useState<string>("1st Year");
  const [branchOption, setBranchOption] = useState<string>("CSE");
  const [customBranch, setCustomBranch] = useState("");
  const [collegeName, setCollegeName] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [githubUrl, setGithubUrl] = useState("");
  const [bio, setBio] = useState("");

  // Avatar selection during signup
  const [avatarPalette, setAvatarPalette] = useState<AvatarPaletteId>("emerald");
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | null>(null);

  const [errorMessage, setErrorMessage] = useState(
    errorParam
      ? errorParam === "auth_callback_failed"
        ? "Authentication callback failed. Try again."
        : errorParam === "missing_auth_code"
        ? "OAuth authentication code missing. Please try signing in again."
        : decodeURIComponent(errorParam)
      : sessionParam === "expired"
      ? "Your session expired or you are signed out. Please log in again to continue."
      : ""
  );
  const [successMessage, setSuccessMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [socialLoading, setSocialLoading] = useState<"google" | "github" | null>(null);
  const [showNotificationStep, setShowNotificationStep] = useState(false);

  // Redirect if already logged in (unless showing post-signup notification prompt)
  useEffect(() => {
    if (showNotificationStep) return;
    supabase.auth
      .getUser()
      .then(({ data: { user } }) => {
        if (user) router.replace(redirectTarget);
      })
      .catch(() => {
        // Safe fallback if unconfigured
      });
  }, [showNotificationStep, redirectTarget, router, supabase]);

  const effectiveBranch =
    branchOption === "OTHER" ? customBranch.trim().toUpperCase() : branchOption;

  const strength = getPasswordStrengthScore(password);

  // Social OAuth Sign-In / Registration
  const handleSocialSignIn = async (provider: "google" | "github") => {
    const providerName = provider === "google" ? "Google" : "GitHub";
    setErrorMessage("");
    setSocialLoading(provider);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: `${window.location.origin}/api/auth/callback?next=${encodeURIComponent(
            redirectTarget
          )}`,
        },
      });
      if (error) {
        setErrorMessage(error.message);
        setSocialLoading(null);
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : `${providerName} sign in failed`;
      setErrorMessage(message);
      setSocialLoading(null);
    }
  };

  // Manual Avatar File Picker
  const handleAvatarFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const validationErr = validateAvatarFile(file);
    if (validationErr) {
      setErrorMessage(validationErr);
      return;
    }
    setErrorMessage("");
    setAvatarFile(file);
    const preview = URL.createObjectURL(file);
    setAvatarPreviewUrl(preview);
  };

  // ── Login ─────────────────────────────────────────────────────────────────
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");

    if (!isValidEmail(email)) {
      setErrorMessage("Please enter a valid email address.");
      return;
    }
    if (!password) {
      setErrorMessage("Please enter your password.");
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        setErrorMessage(error.message);
      } else {
        setSuccessMessage("Authenticated! Entering CampusGrow...");
        router.replace(redirectTarget);
        router.refresh();
      }
    } finally {
      setLoading(false);
    }
  };

  // ── Complete Manual Registration ──────────────────────────────────────────
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    if (name.trim().length < 2) {
      setErrorMessage("Please enter your full name (at least 2 characters).");
      return;
    }
    if (!isValidEmail(email)) {
      setErrorMessage("Please enter a valid email address.");
      return;
    }
    const dobErr = validateDateOfBirth(dob);
    if (dobErr) {
      setErrorMessage(dobErr);
      return;
    }
    if (!year) {
      setErrorMessage("Please select your current year of study.");
      return;
    }
    if (!effectiveBranch) {
      setErrorMessage("Please select or enter your engineering branch.");
      return;
    }
    if (collegeName.trim().length < 2) {
      setErrorMessage("Please enter your college or institution name.");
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
    const pwErr = validatePasswordStrength(password);
    if (pwErr) {
      setErrorMessage(pwErr);
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage("Password and confirmation do not match.");
      return;
    }

    setLoading(true);
    try {
      const generatedToken = buildGeneratedAvatarToken(avatarPalette);
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            name: name.trim(),
            branch: effectiveBranch,
            year,
            college_name: collegeName.trim(),
            date_of_birth: dob,
            linkedin_url: linkedinUrl.trim() || null,
            github_url: githubUrl.trim() || null,
            bio: bio.trim() || null,
            avatar_url: generatedToken,
            avatar_type: "generated",
            profile_completed: true,
          },
          emailRedirectTo: `${window.location.origin}/api/auth/callback?next=/dashboard`,
        },
      });

      if (error) {
        if (
          error.message.toLowerCase().includes("already registered") ||
          error.message.toLowerCase().includes("already exists")
        ) {
          setErrorMessage(
            "An account with this email already exists. Please sign in instead."
          );
        } else {
          setErrorMessage(error.message);
        }
        return;
      }

      // Supabase returns empty identities when email already exists with confirmation enabled
      if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        setErrorMessage("An account with this email already exists. Please sign in instead.");
        return;
      }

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

      if (data?.session && data.user) {
        // Upload custom avatar picture if selected
        if (avatarFile) {
          const fd = new FormData();
          fd.append("file", avatarFile);
          await fetch("/api/profile/avatar", { method: "POST", body: fd }).catch(() => null);
        }

        // Persist complete profile row explicitly
        await supabase
          .from("profiles")
          .update({
            name: name.trim(),
            branch: effectiveBranch,
            year,
            college_name: collegeName.trim(),
            date_of_birth: dob,
            linkedin_url: linkedinUrl.trim() || null,
            github_url: githubUrl.trim() || null,
            bio: bio.trim() || null,
            profile_completed: true,
          })
          .eq("id", data.user.id);

        setSuccessMessage("Account created! Setting up your learning space...");
        setShowNotificationStep(true);
      } else {
        setSuccessMessage(
          "Account created! Check your email inbox to confirm your address, then sign in."
        );
        setMode("login");
      }
    } finally {
      setLoading(false);
    }
  };

  if (showNotificationStep) {
    return (
      <div className="min-h-screen bg-[#F6FAF8] text-[#0F1E28] flex flex-col justify-center items-center px-4 py-12">
        <NotificationPermissionPrompt
          onComplete={() => {
            router.replace("/dashboard");
            router.refresh();
          }}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F6FAF8] text-[#0F1E28] flex flex-col justify-center py-20 px-4 sm:px-6 lg:px-8">
      <header className="fixed top-0 left-0 w-full z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur-md px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between">
        <BrandLogo subtitle={BRAND_TAGLINE} className="-ml-1" />
        <Link
          href="/"
          className="text-xs font-semibold text-[#4B6370] hover:text-[#16865A] transition"
        >
          ← Home
        </Link>
      </header>

      <div className={`mx-auto w-full ${mode === "register" ? "max-w-2xl" : "max-w-md"}`}>
        <div className="text-center">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F1E28]">
            {mode === "register" ? "Create your CampusGrow account" : "Welcome back to CampusGrow"}
          </h1>
          <p className="mt-1.5 text-sm text-[#4B6370]">{BRAND_TAGLINE}</p>
        </div>

        <div className="mt-7 rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-sm">
          {/* OAuth Social Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
            <button
              type="button"
              onClick={() => handleSocialSignIn("google")}
              disabled={socialLoading !== null}
              className="flex items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white py-2.5 px-4 text-xs font-semibold text-[#0F1E28] hover:bg-slate-50 transition cursor-pointer disabled:opacity-60"
            >
              <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
              <span>{socialLoading === "google" ? "Connecting..." : "Continue with Google"}</span>
            </button>

            <button
              type="button"
              onClick={() => handleSocialSignIn("github")}
              disabled={socialLoading !== null}
              className="flex items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white py-2.5 px-4 text-xs font-semibold text-[#0F1E28] hover:bg-slate-50 transition cursor-pointer disabled:opacity-60"
            >
              <svg className="h-4 w-4 fill-current shrink-0" viewBox="0 0 24 24">
                <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
              </svg>
              <span>{socialLoading === "github" ? "Connecting..." : "Continue with GitHub"}</span>
            </button>
          </div>

          <div className="relative my-5">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200" />
            </div>
            <div className="relative flex justify-center text-[11px] uppercase tracking-wider">
              <span className="bg-white px-3 text-slate-400 font-semibold">Or continue with email</span>
            </div>
          </div>

          {/* Mode Tabs */}
          <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1 mb-5">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setErrorMessage("");
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition cursor-pointer ${
                mode === "login"
                  ? "bg-white text-[#0F1E28] shadow-xs"
                  : "text-slate-500 hover:text-[#0F1E28]"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setErrorMessage("");
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition cursor-pointer ${
                mode === "register"
                  ? "bg-white text-[#0F1E28] shadow-xs"
                  : "text-slate-500 hover:text-[#0F1E28]"
              }`}
            >
              Create Account
            </button>
          </div>

          {errorMessage && (
            <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
              {errorMessage}
            </div>
          )}
          {successMessage && (
            <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
              {successMessage}
            </div>
          )}

          {mode === "login" ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#0F1E28] mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@college.edu"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#16865A] focus:ring-2 focus:ring-[#16865A]/20"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-[#0F1E28]">Password</label>
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="text-xs font-semibold text-slate-500 hover:text-[#16865A] cursor-pointer"
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#16865A] focus:ring-2 focus:ring-[#16865A]/20"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-[#16865A] hover:bg-[#0B7650] py-3 text-sm font-semibold text-white transition cursor-pointer disabled:opacity-60"
              >
                {loading ? "Signing in..." : "Sign In to CampusGrow →"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-6">
              {/* Section 1: Personal Information */}
              <div className="space-y-4">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#16865A] border-b border-slate-100 pb-1.5">
                  1. Personal Information
                </h2>

                {/* Profile Picture Picker */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-3.5 rounded-xl bg-slate-50/80 border border-slate-200/70">
                  <StudentAvatar
                    name={name || "CG"}
                    avatarUrl={avatarPreviewUrl || buildGeneratedAvatarToken(avatarPalette)}
                    avatarType={avatarPreviewUrl ? "uploaded" : "generated"}
                    sizeClass="h-14 w-14"
                    textClass="text-base"
                  />
                  <div className="flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-[#0F1E28] hover:border-[#16865A] cursor-pointer transition">
                        Upload Photo
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={handleAvatarFileChange}
                          className="hidden"
                        />
                      </label>
                      {avatarPreviewUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            setAvatarFile(null);
                            setAvatarPreviewUrl(null);
                          }}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                      <span className="text-[11px] text-slate-500">JPG, PNG, WEBP up to 2 MB</span>
                    </div>
                    {!avatarPreviewUrl && (
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-slate-500">Or generated avatar:</span>
                        {AVATAR_PALETTES.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => setAvatarPalette(p.id)}
                            title={p.label}
                            className={`h-5 w-5 rounded-full cursor-pointer border-2 transition ${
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
                    <label className="block text-xs font-semibold text-[#0F1E28] mb-1">
                      Full Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g., Ananya Sharma"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-[#16865A]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0F1E28] mb-1">
                      Email Address <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="ananya@college.edu"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-[#16865A]"
                    />
                  </div>
                </div>

                <div className="sm:w-1/2">
                  <label className="block text-xs font-semibold text-[#0F1E28] mb-1">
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
              </div>

              {/* Section 2: Academic Information */}
              <div className="space-y-4">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#16865A] border-b border-slate-100 pb-1.5">
                  2. Academic Information
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#0F1E28] mb-1">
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
                    <label className="block text-xs font-semibold text-[#0F1E28] mb-1">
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
                      <option value="OTHER">Other Branch (Specify)</option>
                    </select>
                  </div>
                </div>

                {branchOption === "OTHER" && (
                  <div>
                    <label className="block text-xs font-semibold text-[#0F1E28] mb-1">
                      Enter Your Branch <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={customBranch}
                      onChange={(e) => setCustomBranch(e.target.value)}
                      placeholder="e.g., ECE, Mechanical, Aerospace"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-[#16865A]"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-[#0F1E28] mb-1">
                    College Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    list="college-suggestions"
                    value={collegeName}
                    onChange={(e) => setCollegeName(e.target.value)}
                    placeholder="Start typing or enter your college name"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-[#16865A]"
                  />
                  <datalist id="college-suggestions">
                    {COLLEGE_SUGGESTIONS.map((col) => (
                      <option key={col} value={col} />
                    ))}
                  </datalist>
                </div>
              </div>

              {/* Section 3: Professional Information (Optional) */}
              <div className="space-y-4">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#16865A] border-b border-slate-100 pb-1.5">
                  3. Professional Information <span className="text-slate-400 font-normal">(Optional)</span>
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#0F1E28] mb-1">
                      LinkedIn Profile URL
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
                    <label className="block text-xs font-semibold text-[#0F1E28] mb-1">
                      GitHub Profile URL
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
                  <label className="block text-xs font-semibold text-[#0F1E28] mb-1">
                    Short Bio
                  </label>
                  <textarea
                    rows={2}
                    maxLength={300}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="What are you excited to build or master in engineering?"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-[#16865A]"
                  />
                </div>
              </div>

              {/* Section 4: Account Security */}
              <div className="space-y-4">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#16865A] border-b border-slate-100 pb-1.5">
                  4. Account Security
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-semibold text-[#0F1E28]">
                        Create Password <span className="text-rose-500">*</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="text-[11px] font-semibold text-slate-500 hover:text-[#16865A] cursor-pointer"
                      >
                        {showPassword ? "Hide" : "Show"}
                      </button>
                    </div>
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min 8 chars, A-Z, a-z, 0-9"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-[#16865A]"
                    />
                    {password && (
                      <div className="mt-1.5 flex items-center gap-2">
                        <div className="flex-1 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full transition-all ${
                              strength.label === "Strong"
                                ? "bg-emerald-500"
                                : strength.label === "Fair"
                                ? "bg-amber-500"
                                : "bg-rose-500"
                            }`}
                            style={{ width: `${strength.percent}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-semibold text-slate-500">
                          {strength.label}
                        </span>
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-semibold text-[#0F1E28]">
                        Confirm Password <span className="text-rose-500">*</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="text-[11px] font-semibold text-slate-500 hover:text-[#16865A] cursor-pointer"
                      >
                        {showConfirmPassword ? "Hide" : "Show"}
                      </button>
                    </div>
                    <input
                      type={showConfirmPassword ? "text" : "password"}
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-[#16865A]"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-[#16865A] hover:bg-[#0B7650] py-3 text-sm font-semibold text-white transition cursor-pointer disabled:opacity-60"
              >
                {loading ? "Creating your CampusGrow account..." : "Create Student Account →"}
              </button>
            </form>
          )}
        </div>

        <p className="mt-6 text-center text-xs text-slate-500">
          CampusGrow · {BRAND_TAGLINE}
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#F6FAF8] text-sm font-medium text-[#4B6370]">
          Loading CampusGrow...
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
