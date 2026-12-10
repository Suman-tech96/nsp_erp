import { NextRequest } from "next/server";
import { z } from "zod";
import { ok, fail } from "@/lib/api/response";
import { setAuthCookies } from "@/lib/auth/jwt";
import { AuthError, loginWithPassword } from "@/modules/shared/auth.service";

const schema = z.object({
  identifier: z.string().min(2), // email or studentIdCode
  password: z.string().min(6),
  otpCode: z.string().length(6).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return fail("VALIDATION_ERROR", "Invalid login payload.", 400, parsed.error.flatten());
    }
    const ip = req.headers.get("x-forwarded-for") ?? undefined;
    const result = await loginWithPassword(
      parsed.data.identifier,
      parsed.data.password,
      parsed.data.otpCode,
      ip
    );

    if (result.requires2FA) {
      return ok({
        requires2FA: true,
        email: result.email,
        expiresInSeconds: result.expiresInSeconds,
      });
    }

    await setAuthCookies(result.accessToken, result.refreshToken);
    return ok({ requires2FA: false, user: result.user });
  } catch (err) {
    if (err instanceof AuthError) {
      return fail(err.code, err.message, err.status);
    }
    return fail("INTERNAL_ERROR", "Login failed.", 500);
  }
}
