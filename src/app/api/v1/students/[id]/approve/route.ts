import { NextRequest } from "next/server";
import { ok, fail } from "@/lib/api/response";
import { requirePermission } from "@/lib/rbac/guard";
import { approveStudentSchema } from "@/lib/validators/student.schema";
import { approveOrRejectStudent, ServiceError } from "@/modules/shared/student.service";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission(req, "students_parent_links", "A");
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = approveStudentSchema.safeParse(body);
    if (!parsed.success) {
      return fail("VALIDATION_ERROR", "Invalid approval payload.", 400, parsed.error.flatten());
    }

    const ip = req.headers.get("x-forwarded-for") ?? undefined;
    const student = await approveOrRejectStudent(id, parsed.data, {
      id: auth.user.id,
      role: auth.user.role,
      ip,
    });
    return ok(student);
  } catch (err) {
    if (err instanceof ServiceError) {
      return fail(err.code, err.message, err.status);
    }
    console.error("[Students:Approve]", err);
    return fail("INTERNAL_ERROR", "Failed to process student approval.", 500);
  }
}
