import { connectDB } from "@/db/connection";
import { AuditLogModel } from "@/db/models/system/audit-log.model";
import { maskMobile } from "@/lib/utils/mask";

export interface AuditEntryInput {
  actorId?: string;
  actorRole?: string;
  action: string;
  area: string;
  targetId?: string;
  status?: "success" | "failure";
  details?: Record<string, unknown>;
  ip?: string;
}

function sanitizeDetails(details?: Record<string, unknown>) {
  if (!details) return undefined;
  const copy: Record<string, unknown> = { ...details };
  if (typeof copy.mobile === "string") {
    copy.mobile = maskMobile(copy.mobile);
  }
  return copy;
}

export async function recordAudit(entry: AuditEntryInput): Promise<void> {
  try {
    await connectDB();
    await AuditLogModel.create({
      actorId: entry.actorId,
      actorRole: entry.actorRole,
      action: entry.action,
      area: entry.area,
      targetId: entry.targetId,
      status: entry.status ?? "success",
      details: sanitizeDetails(entry.details),
      ip: entry.ip,
    });
  } catch (err) {
    console.error("[AuditLog] Failed to write audit record:", err);
  }
}
