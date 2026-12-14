import { NextRequest } from "next/server";
import { connectDB } from "@/db/connection";
import { UserModel } from "@/db/models/access/user.model";
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  signAccessToken,
  verifyAccessToken,
  verifyRefreshToken,
} from "@/lib/auth/jwt";
import { hasPermission } from "@/lib/rbac/permissions";
import { fail } from "@/lib/api/response";
import { setCurrentActor } from "@/db/plugins/audit-fields.plugin";
import type { SessionUser } from "@/types/auth";
import type { PermissionAction, PermissionArea } from "@/types/permissions";

export type AuthResult =
  | { ok: true; user: SessionUser }
  | { ok: false; response: ReturnType<typeof fail> };

export async function requireAuth(req: NextRequest): Promise<AuthResult> {
  const bearer = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  const cookieToken = req.cookies.get(ACCESS_COOKIE)?.value;
  const token = bearer || cookieToken;

  let payload = token ? await verifyAccessToken(token) : null;
  let refreshedFromCookie = false;

  if (!payload && !bearer) {
    const refreshToken = req.cookies.get(REFRESH_COOKIE)?.value;
    if (refreshToken) {
      payload = await verifyRefreshToken(refreshToken);
      refreshedFromCookie = Boolean(payload);
    }
  }

  if (!payload) {
    return { ok: false, response: fail("UNAUTHORIZED", "Authentication required.", 401) };
  }

  await connectDB();
  const dbUser = await UserModel.findById(payload.sub)
    .select("status sessionVersion role name studentTypes")
    .lean();

  if (!dbUser || dbUser.status !== "active") {
    return { ok: false, response: fail("ACCOUNT_INACTIVE", "Account is inactive or deactivated.", 403) };
  }

  if (dbUser.sessionVersion !== payload.sessionVersion) {
    return { ok: false, response: fail("SESSION_REVOKED", "Session has been ended.", 401) };
  }

  const sessionUser: SessionUser = {
    id: payload.sub,
    role: dbUser.role,
    name: dbUser.name,
    studentTypes: dbUser.studentTypes ?? [],
    sessionVersion: dbUser.sessionVersion,
  };

  if (refreshedFromCookie) {
    try {
      const { cookies } = await import("next/headers");
      const jar = await cookies();
      const newAccess = await signAccessToken(sessionUser);
      jar.set(ACCESS_COOKIE, newAccess, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 15 * 60,
      });
    } catch {
      // Ignore if cookies cannot be mutated in this context
    }
  }

  setCurrentActor({ userId: sessionUser.id, userName: sessionUser.name });

  return {
    ok: true,
    user: sessionUser,
  };
}

export async function requirePermission(
  req: NextRequest,
  area: PermissionArea,
  action: PermissionAction
): Promise<AuthResult> {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth;

  if (!hasPermission(auth.user.role, area, action)) {
    return {
      ok: false,
      response: fail(
        "FORBIDDEN",
        `Role '${auth.user.role}' does not have '${action}' permission on '${area}'.`,
        403
      ),
    };
  }
  return auth;
}
