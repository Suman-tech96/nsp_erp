import { NextRequest } from "next/server";
import { ok, fail } from "@/lib/api/response";
import { requirePermission } from "@/lib/rbac/guard";
import { bulkImportStudents } from "@/modules/shared/student.service";

export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, "students_parent_links", "C");
  if (!auth.ok) return auth.response;

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!file || !(file instanceof File)) {
      return fail("VALIDATION_ERROR", "Please upload a CSV or Excel (.xlsx) file.", 400);
    }
    const buffer = Buffer.from(await file.arrayBuffer());
    const ip = req.headers.get("x-forwarded-for") ?? undefined;

    const report = await bulkImportStudents(buffer, {
      id: auth.user.id,
      role: auth.user.role,
      ip,
    });
    return ok(report);
  } catch {
    return fail("INTERNAL_ERROR", "Bulk import failed.", 500);
  }
}
