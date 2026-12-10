import crypto from "crypto";

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB (Section 8)
export const ALLOWED_DOC_EXTENSIONS = [".pdf", ".jpg", ".jpeg", ".png"];

export function validateDocumentFile(fileName: string, sizeBytes: number): {
  valid: boolean;
  reason?: string;
} {
  const lower = fileName.toLowerCase();
  const extOk = ALLOWED_DOC_EXTENSIONS.some((ext) => lower.endsWith(ext));
  if (!extOk) {
    return { valid: false, reason: "Only PDF, JPG, and PNG files up to 10 MB are allowed." };
  }
  if (sizeBytes <= 0 || sizeBytes > MAX_UPLOAD_BYTES) {
    return { valid: false, reason: "File size must be between 1 byte and 10 MB." };
  }
  return { valid: true };
}

export function createSignedDownloadUrl(
  storageKey: string,
  expiresInSeconds = 300
): { url: string; expiresAt: number; signature: string } {
  const expiresAt = Math.floor(Date.now() / 1000) + expiresInSeconds;
  const secret = process.env.JWT_ACCESS_SECRET || "dev_storage_secret";
  const signature = crypto
    .createHmac("sha256", secret)
    .update(`${storageKey}:${expiresAt}`)
    .digest("hex");

  return {
    url: `/api/v1/documents?download=${encodeURIComponent(storageKey)}&exp=${expiresAt}&sig=${signature}`,
    expiresAt,
    signature,
  };
}

export function verifySignedDownload(
  storageKey: string,
  exp: number,
  sig: string
): boolean {
  if (Math.floor(Date.now() / 1000) > exp) return false;
  const secret = process.env.JWT_ACCESS_SECRET || "dev_storage_secret";
  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${storageKey}:${exp}`)
    .digest("hex");
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(sig, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
