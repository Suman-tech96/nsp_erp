import { NextRequest } from "next/server";
import { connectDB } from "@/db/connection";
import { StudentModel } from "@/db/models/people/student.model";
import { ok, fail } from "@/lib/api/response";
import { requireAuth } from "@/lib/rbac/guard";
import { updateStudentProfileSchema } from "@/lib/validators/student.schema";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  await connectDB();
  const student = await StudentModel.findOne({ userId: auth.user.id }).lean();
  if (!student) {
    return fail("NOT_FOUND", "Student profile not found.", 404);
  }
  return ok(student);
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  const body = await req.json();
  const parsed = updateStudentProfileSchema.safeParse(body);
  if (!parsed.success) {
    return fail("VALIDATION_ERROR", "Invalid profile update.", 400, parsed.error.flatten());
  }

  await connectDB();
  const updated = await StudentModel.findOneAndUpdate(
    { userId: auth.user.id },
    { $set: parsed.data },
    { new: true }
  ).lean();

  if (!updated) {
    return fail("NOT_FOUND", "Student profile not found.", 404);
  }
  return ok(updated);
}
