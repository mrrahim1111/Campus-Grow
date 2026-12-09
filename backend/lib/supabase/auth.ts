import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

export type UserRole = "student" | "instructor" | "admin";

export interface AuthResult {
  user: User | null;
  authMethod: "cookie" | "bearer" | "none";
}

/**
 * Resolves the authenticated Supabase user from either:
 * 1) SSR HTTP cookies (Web), or
 * 2) `Authorization: Bearer <access_token>` header (iOS / Android mobile).
 */
export async function getAuthenticatedUser(req?: Request): Promise<AuthResult> {
  try {
    const supabase = await createClient();
    const {
      data: { user: cookieUser },
    } = await supabase.auth.getUser();
    if (cookieUser) {
      return { user: cookieUser, authMethod: "cookie" };
    }
  } catch {
    // Fall through to Bearer token check
  }

  if (req) {
    const authHeader = req.headers.get("authorization") || req.headers.get("Authorization");
    const bearerToken = authHeader?.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : null;

    if (bearerToken) {
      try {
        const {
          data: { user: tokenUser },
        } = await supabaseAdmin.auth.getUser(bearerToken);
        if (tokenUser) {
          return { user: tokenUser, authMethod: "bearer" };
        }
      } catch {
        // Invalid or expired token
      }
    }
  }

  return { user: null, authMethod: "none" };
}

export async function getUserRole(user: User): Promise<UserRole> {
  const appMetaRole = user.app_metadata?.role;
  if (appMetaRole === "admin" || appMetaRole === "instructor" || appMetaRole === "student") {
    return appMetaRole;
  }

  try {
    const { data } = await supabaseAdmin
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    const dbRole = data?.role;
    if (dbRole === "admin" || dbRole === "instructor" || dbRole === "student") {
      return dbRole;
    }
  } catch {
    // Default to student if column not migrated yet
  }

  return "student";
}

export async function requireStaffRole(
  req?: Request,
  allowedRoles: UserRole[] = ["admin", "instructor"]
): Promise<{ user: User; role: UserRole } | { error: string; status: 401 | 403 }> {
  const { user } = await getAuthenticatedUser(req);
  if (!user) {
    return { error: "Authentication required.", status: 401 };
  }

  const role = await getUserRole(user);
  if (!allowedRoles.includes(role)) {
    return { error: "Insufficient permissions for this resource.", status: 403 };
  }

  return { user, role };
}
