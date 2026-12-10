import { NextRequest } from "next/server";
import { ok, fail } from "@/lib/api/response";
import { requirePermission } from "@/lib/rbac/guard";
import { deactivateStudentSchema } from "@/lib/validators/student.schema";
import { deactivateStudent, ServiceError } from "@/modules/shared/student.service";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission(req, "students_parent_links", "D");
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = deactivateStudentSchema.safeParse(body);
    if (!parsed.success) {
      return fail("VALIDATION_ERROR", "Invalid deactivation payload.", 400, parsed.error.flatten());
    }

    const ip = req.headers.get("x-forwarded-for") ?? undefined;
    const student = await deactivateStudent(id, parsed.data, {
      id: auth.user.id,
      role: auth.user.role,
      ip,
    });
    return ok(student);
  } catch (err) {
    if (err instanceof ServiceError) {
      return fail(err.code, err.message, err.status);
    }
    return fail("INTERNAL_ERROR", "Failed to deactivate student.", 500);
  }
}
