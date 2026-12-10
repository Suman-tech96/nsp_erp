import { NextRequest } from "next/server";
import { z } from "zod";
import { ok, fail } from "@/lib/api/response";
import { AuthError, requestEmailOtp } from "@/modules/shared/auth.service";

const schema = z.object({
  email: z.string().email(),
  purpose: z.enum(["login", "register", "2fa", "reset"]).default("login"),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return fail("VALIDATION_ERROR", "Invalid email or purpose.", 400, parsed.error.flatten());
    }
    const ip = req.headers.get("x-forwarded-for") ?? undefined;
    const result = await requestEmailOtp(parsed.data.email, parsed.data.purpose, ip);
    return ok(result);
  } catch (err) {
    if (err instanceof AuthError) {
      return fail(err.code, err.message, err.status);
    }
    return fail("INTERNAL_ERROR", "Failed to send email OTP.", 500);
  }
}
