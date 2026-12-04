// proxy.ts
// Runs on every request — refreshes Supabase session and enforces visitor vs authenticated routing
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Routes that require an authenticated student session
const PROTECTED_ROUTES = [
  "/dashboard",
  "/profile",
  "/workspace",
  "/quiz",
  "/interview",
  "/resume",
  "/projects",
  "/assessment",
  "/onboarding",
  "/mentor",
  "/project-hub",
  "/studio",
  "/learning-hub",
  "/lessons",
  "/progress",
  "/settings",
  "/subscription",
  "/reminders",
  "/career",
  "/discover-role",
  "/terminal",
  "/cohorts",
  "/explore",
  "/community",
  "/admin",
];

function withNoCache(response: NextResponse): NextResponse {
  response.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  response.headers.set("Pragma", "no-cache");
  response.headers.set("Expires", "0");
  return response;
}

export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabaseUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL || "https://whwtzpizozuuubliwwwi.supabase.co";
  const supabaseAnonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "sb_publishable_Y32XDDkG2D5nYHsSkjocjQ_25RcfLSI";

  if (
    !supabaseUrl ||
    !supabaseAnonKey ||
    supabaseUrl.includes("placeholder-project") ||
    supabaseAnonKey === "placeholder-anon-key"
  ) {
    return supabaseResponse;
  }

  try {
    const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    });

    // Refresh session safely on every request
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    const { pathname } = request.nextUrl;

    // Detect if the browser sent Supabase auth cookies that are now expired/invalid
    const hadSessionCookie = request.cookies
      .getAll()
      .some((c) => c.name.startsWith("sb-") && c.name.includes("-auth-token"));

    // 1. Authenticated student opening `/` or `/login` -> redirect immediately to `/dashboard`
    if (user && (pathname === "/" || pathname === "/login")) {
      const dashboardUrl = request.nextUrl.clone();
      dashboardUrl.pathname = "/dashboard";
      dashboardUrl.search = "";
      const res = NextResponse.redirect(dashboardUrl);
      // Copy refreshed cookies if any
      supabaseResponse.cookies.getAll().forEach((c) => {
        res.cookies.set(c);
      });
      return withNoCache(res);
    }

    // 2. Unauthenticated visitor requesting a protected route -> redirect cleanly to `/login`
    const needsAuth = PROTECTED_ROUTES.some(
      (route) => pathname === route || pathname.startsWith(route + "/")
    );

    if (needsAuth && !user) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.searchParams.set("redirect", pathname);
      if (hadSessionCookie || authError) {
        loginUrl.searchParams.set("session", "expired");
      }
      return withNoCache(NextResponse.redirect(loginUrl));
    }

    // Prevent bfcache from exposing `/` or `/login` to authenticated users on back navigation
    if (pathname === "/" || pathname === "/login" || needsAuth) {
      return withNoCache(supabaseResponse);
    }
  } catch (error) {
    console.error("[Proxy/Middleware Auth Warning]:", error);
    return NextResponse.next({ request });
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|api/|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
