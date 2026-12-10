import { NextRequest } from "next/server";
import { z } from "zod";
import { ok, fail } from "@/lib/api/response";
import { setAuthCookies } from "@/lib/auth/jwt";
import { AuthError, verifyEmailOtpAndLogin } from "@/modules/shared/auth.service";

const schema = z.object({
  email: z.string().email(),
  code: z.string().length(6),
  purpose: z.enum(["login", "register", "2fa", "reset"]).default("login"),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return fail("VALIDATION_ERROR", "Invalid email OTP payload.", 400, parsed.error.flatten());
    }
    const ip = req.headers.get("x-forwarded-for") ?? undefined;
    const result = await verifyEmailOtpAndLogin(
      parsed.data.email,
      parsed.data.code,
      parsed.data.purpose,
      ip
    );

    if ("accessToken" in result && result.accessToken && result.refreshToken) {
      await setAuthCookies(result.accessToken, result.refreshToken);
      return ok({ verified: true, user: result.user });
    }
    return ok({ verified: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return fail(err.code, err.message, err.status);
    }
    return fail("INTERNAL_ERROR", "Failed to verify email OTP.", 500);
  }
}
