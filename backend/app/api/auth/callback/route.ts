// app/api/auth/callback/route.ts
// Handles Supabase OAuth (Google, GitHub) and email confirmation callbacks
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const error = searchParams.get("error");
  const errorDescription = searchParams.get("error_description");
  const next = searchParams.get("next") ?? "/dashboard";

  if (error) {
    console.error("[Auth Callback] OAuth error:", error, errorDescription);
    const url = new URL("/login", origin);
    url.searchParams.set("error", errorDescription ?? error);
    return NextResponse.redirect(url.toString());
  }

  if (code) {
    try {
      const supabase = await createClient();
      const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);

      if (exchangeError) {
        console.error("[Auth Callback] Code exchange failed:", exchangeError.message);
        const url = new URL("/login", origin);
        url.searchParams.set("error", exchangeError.message);
        return NextResponse.redirect(url.toString());
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();

      let finalPath = next;

      if (user) {
        // Ensure profiles row exists & inspect completion status
        const { data: profile } = await supabaseAdmin
          .from("profiles")
          .select("id, branch, year, college_name, date_of_birth, profile_completed, github_url, avatar_url, avatar_type")
          .eq("id", user.id)
          .maybeSingle();

        const provider = (user.app_metadata?.provider as string) || "email";
        const ghHandle =
          user.user_metadata?.user_name || user.user_metadata?.preferred_username;
        const suggestedGh =
          provider === "github" && ghHandle ? `https://github.com/${ghHandle}` : null;

        if (!profile) {
          const providerAvatar =
            user.user_metadata?.avatar_url || user.user_metadata?.picture || null;
          await supabaseAdmin.from("profiles").upsert({
            id: user.id,
            email: user.email || "",
            name:
              user.user_metadata?.name ||
              user.user_metadata?.full_name ||
              user.user_metadata?.user_name ||
              null,
            avatar_url: providerAvatar || "generated:emerald",
            avatar_type:
              providerAvatar && (provider === "google" || provider === "github")
                ? provider
                : "generated",
            github_url: suggestedGh,
            profile_completed: false,
          });
          finalPath = `/onboarding/complete-profile?next=${encodeURIComponent(next)}`;
        } else {
          // Backfill GitHub URL if missing on GitHub OAuth sign-in
          if (!profile.github_url && suggestedGh) {
            await supabaseAdmin
              .from("profiles")
              .update({ github_url: suggestedGh })
              .eq("id", user.id);
          }

          const isComplete = Boolean(
            profile.profile_completed &&
              profile.branch &&
              profile.year &&
              profile.college_name &&
              profile.date_of_birth
          );
          if (!isComplete) {
            finalPath = `/onboarding/complete-profile?next=${encodeURIComponent(next)}`;
          }
        }
      }

      const forwardedHost = request.headers.get("x-forwarded-host");
      const isLocalEnv = process.env.NODE_ENV === "development";

      if (isLocalEnv) {
        return NextResponse.redirect(`${origin}${finalPath}`);
      } else if (forwardedHost) {
        return NextResponse.redirect(`https://${forwardedHost}${finalPath}`);
      } else {
        return NextResponse.redirect(`${origin}${finalPath}`);
      }
    } catch (err) {
      console.error("[Auth Callback Crash Prevented]:", err);
      const url = new URL("/login", origin);
      url.searchParams.set("error", "auth_session_failed");
      return NextResponse.redirect(url.toString());
    }
  }

  console.error("[Auth Callback] No code in callback URL");
  return NextResponse.redirect(`${origin}/login?error=missing_auth_code`);
}
