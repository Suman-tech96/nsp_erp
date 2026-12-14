import { NextRequest } from "next/server";
import { z } from "zod";
import { connectDB } from "@/db/connection";
import { InstitutionSettingModel } from "@/db/models/system/institution-setting.model";
import { ok, fail } from "@/lib/api/response";
import { requirePermission } from "@/lib/rbac/guard";
import { recordAudit } from "@/modules/shared/audit.service";

const updateSchema = z.object({
  institutionName: z.string().min(2).optional(),
  lowAttendanceThreshold: z.number().min(1).max(100).optional(),
  attendanceEditLockHours: z.number().min(1).max(168).optional(),
  enableFeesModule: z.boolean().optional(),
  enableManagementDashboard: z.boolean().optional(),
  enableSuperAdminDashboard: z.boolean().optional(),
  smsSenderId: z.string().optional(),
  dltEntityId: z.string().optional(),
  upiId: z.string().trim().optional(),
  feeQrCodeUrl: z.string().trim().optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requirePermission(req, "settings_roles", "R");
  if (!auth.ok) return auth.response;

  await connectDB();
  const settings = await InstitutionSettingModel.findOneAndUpdate(
    {},
    { $setOnInsert: {} },
    { upsert: true, new: true }
  ).lean();
  return ok(settings);
}

export async function PATCH(req: NextRequest) {
  const auth = await requirePermission(req, "settings_roles", "U");
  if (!auth.ok) return auth.response;

  const body = await req.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return fail("VALIDATION_ERROR", "Invalid settings payload.", 400, parsed.error.flatten());
  }

  if (
    (parsed.data.upiId !== undefined || parsed.data.feeQrCodeUrl !== undefined) &&
    auth.user.role !== "super_admin"
  ) {
    return fail("FORBIDDEN", "Only Super Admin can edit UPI ID and QR Scanner settings.", 403);
  }

  await connectDB();
  const updated = await InstitutionSettingModel.findOneAndUpdate(
    {},
    { $set: parsed.data },
    { new: true, upsert: true }
  ).lean();

  await recordAudit({
    actorId: auth.user.id,
    actorRole: auth.user.role,
    action: "settings_update",
    area: "settings_roles",
    details: parsed.data,
    ip: req.headers.get("x-forwarded-for") ?? undefined,
  });

  return ok(updated);
}
