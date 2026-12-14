import { NextRequest } from "next/server";
import { connectDB } from "@/db/connection";
import { InstitutionSettingModel } from "@/db/models/system/institution-setting.model";
import { ok } from "@/lib/api/response";
import { requirePermission } from "@/lib/rbac/guard";

export async function GET(req: NextRequest) {
  const auth = await requirePermission(req, "fees", "R");
  if (!auth.ok) return auth.response;

  await connectDB();
  const settings = await InstitutionSettingModel.findOne()
    .select("institutionName upiId feeQrCodeUrl")
    .lean();

  return ok({
    institutionName: settings?.institutionName || "Nitya Sundaram Institution",
    upiId: settings?.upiId || "",
    feeQrCodeUrl: settings?.feeQrCodeUrl || "",
  });
}
