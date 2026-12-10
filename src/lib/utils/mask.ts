/**
 * Masks mobile numbers for logs and audit records (DPDP NFR-005).
 * Example: "9876543210" -> "******3210"
 */
export function maskMobile(mobile?: string | null): string {
  if (!mobile) return "";
  const digits = mobile.replace(/\s+/g, "");
  if (digits.length <= 4) return "****";
  return `${"*".repeat(digits.length - 4)}${digits.slice(-4)}`;
}
