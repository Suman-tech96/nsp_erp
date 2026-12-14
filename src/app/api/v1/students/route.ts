import { NextRequest } from "next/server";
import { ok, fail } from "@/lib/api/response";
import { requireAuth, requirePermission } from "@/lib/rbac/guard";
import { registerStudentSchema } from "@/lib/validators/student.schema";
import { listStudents, registerStudent, ServiceError } from "@/modules/shared/student.service";
import type { StudentType } from "@/types/auth";

export async function GET(req: NextRequest) {
  const auth = await requirePermission(req, "students_parent_links", "R");
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const search = searchParams.get("search") ?? undefined;
  const typeParam = searchParams.get("type");
  const type = typeParam === "normal" || typeParam === "course" ? (typeParam as StudentType) : undefined;
  const status = searchParams.get("status") ?? undefined;
  const page = Number(searchParams.get("page") || 1);
  const limit = Number(searchParams.get("limit") || 20);

  const result = await listStudents({ search, type, status, page, limit });
  return ok(result.items, 200, {
    page: result.page,
    limit: result.limit,
    total: result.total,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = registerStudentSchema.safeParse(body);
    if (!parsed.success) {
      return fail("VALIDATION_ERROR", "Invalid registration data.", 400, parsed.error.flatten());
    }

    const auth = await requireAuth(req);
    const ip = req.headers.get("x-forwarded-for") ?? undefined;

    // Always verify Email OTP before creating a student admission record
    const student = await registerStudent(
      parsed.data,
      auth.ok ? { id: auth.user.id, role: auth.user.role, ip } : { id: "", role: "applicant", ip },
      true
    );

    return ok(student, 201);
  } catch (err) {
    if (err instanceof ServiceError) {
      return fail(err.code, err.message, err.status);
    }
    console.error("[Students:POST]", err);
    const msg = err instanceof Error ? err.message : "Failed to register student.";
    return fail("INTERNAL_ERROR", msg, 500);
  }
}
