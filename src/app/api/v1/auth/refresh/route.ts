import { NextRequest } from "next/server";
import { ok, fail } from "@/lib/api/response";
import { REFRESH_COOKIE, setAuthCookies } from "@/lib/auth/jwt";
import { AuthError, refreshSession } from "@/modules/shared/auth.service";

export async function POST(req: NextRequest) {
  try {
    const refreshToken = req.cookies.get(REFRESH_COOKIE)?.value;
    if (!refreshToken) {
      return fail("UNAUTHORIZED", "Refresh token missing.", 401);
    }
    const result = await refreshSession(refreshToken);
    await setAuthCookies(result.accessToken, result.refreshToken);
    return ok({ user: result.user });
  } catch (err) {
    if (err instanceof AuthError) {
      return fail(err.code, err.message, err.status);
    }
    return fail("INTERNAL_ERROR", "Failed to refresh session.", 500);
  }
}
