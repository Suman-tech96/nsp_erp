import { NextRequest, NextResponse } from "next/server";
import { ok } from "@/lib/api/response";
import { requirePermission } from "@/lib/rbac/guard";
import {
  buildReportData,
  exportRowsToXlsxBuffer,
  type ReportType,
} from "@/modules/shared/report.service";

export async function GET(req: NextRequest) {
  const auth = await requirePermission(req, "students_parent_links", "E");
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const typeParam = searchParams.get("type");
  const type: ReportType =
    typeParam === "normal" || typeParam === "course" ? typeParam : "combined";
  const format = searchParams.get("format") || "json";

  const report = await buildReportData(type);

  if (format === "xlsx") {
    const buffer = exportRowsToXlsxBuffer(report.rows);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="erp_${type}_report.xlsx"`,
      },
    });
  }

  return ok(report);
}
