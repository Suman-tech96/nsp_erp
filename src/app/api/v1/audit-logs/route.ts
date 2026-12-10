import { NextRequest } from "next/server";
import { connectDB } from "@/db/connection";
import { AuditLogModel } from "@/db/models/system/audit-log.model";
import { ok } from "@/lib/api/response";
import { requirePermission } from "@/lib/rbac/guard";

export async function GET(req: NextRequest) {
  const auth = await requirePermission(req, "audit_logs", "R");
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || 20)));
  const area = searchParams.get("area");
  const action = searchParams.get("action");

  const filter: Record<string, unknown> = {};
  if (area) filter.area = area;
  if (action) filter.action = action;

  await connectDB();
  const [items, total] = await Promise.all([
    AuditLogModel.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    AuditLogModel.countDocuments(filter),
  ]);

  return ok(items, 200, { page, limit, total });
}
