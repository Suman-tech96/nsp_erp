import crypto from "crypto";

export const OTP_LENGTH = 6;
export const OTP_EXPIRY_MINUTES = 5;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_COOLDOWN_SECONDS = 60;
export const OTP_MAX_RESENDS = 5;

export function generateOtpCode(): string {
  const num = crypto.randomInt(0, 1_000_000);
  return num.toString().padStart(OTP_LENGTH, "0");
}

export function hashOtp(email: string, code: string): string {
  const secret = process.env.OTP_HASH_SECRET || "dev_otp_secret_change_in_prod";
  return crypto
    .createHmac("sha256", secret)
    .update(`${email.trim().toLowerCase()}:${code.trim()}`)
    .digest("hex");
}

export function verifyOtpHash(email: string, code: string, expectedHash: string): boolean {
  const actual = hashOtp(email, code);
  const aBuf = Buffer.from(actual, "hex");
  const bBuf = Buffer.from(expectedHash, "hex");
  if (aBuf.length !== bBuf.length) return false;
  return crypto.timingSafeEqual(aBuf, bBuf);
}
