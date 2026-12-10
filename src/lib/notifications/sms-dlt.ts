import { maskMobile } from "@/lib/utils/mask";
import { recordAudit } from "@/modules/shared/audit.service";

const MAX_RETRIES = 3; // Workflow 11: retry SMS 3 times

export async function sendSmsWithRetry(
  mobile: string,
  message: string,
  context?: { studentId?: string }
): Promise<{ delivered: boolean; attempts: number }> {
  const apiKey = process.env.SMS_API_KEY;
  const senderId = process.env.SMS_SENDER_ID;
  const entityId = process.env.SMS_DLT_ENTITY_ID;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      if (!apiKey || !senderId || !entityId) {
        console.info(
          `[SMS:DevConsole] To: ${maskMobile(mobile)} | Attempt ${attempt} | ${message}`
        );
        return { delivered: true, attempts: attempt };
      }

      // Production DLT gateway hook (plugs into provider URL)
      const gatewayUrl = process.env.SMS_GATEWAY_URL;
      if (gatewayUrl) {
        const res = await fetch(gatewayUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({ mobile, senderId, entityId, message }),
        });
        if (!res.ok) throw new Error(`SMS HTTP ${res.status}`);
      }
      return { delivered: true, attempts: attempt };
    } catch (err) {
      if (attempt === MAX_RETRIES) {
        await recordAudit({
          action: "sms_delivery_failure",
          area: "notifications",
          targetId: context?.studentId,
          status: "failure",
          details: {
            mobile,
            attempts: MAX_RETRIES,
            error: err instanceof Error ? err.message : "SMS delivery failed",
          },
        });
        return { delivered: false, attempts: MAX_RETRIES };
      }
    }
  }
  return { delivered: false, attempts: MAX_RETRIES };
}
