import { NextRequest } from "next/server";
import { z } from "zod";
import { connectDB } from "@/db/connection";
import { CourseModel } from "@/db/models/academics/course.model";
import { ok, fail } from "@/lib/api/response";
import { requirePermission } from "@/lib/rbac/guard";
import { createCourse, listCourses } from "@/modules/academic/course.service";
import { ServiceError } from "@/modules/shared/student.service";

const createSchema = z.object({
  name: z.string().min(2),
  code: z.string().min(2),
  description: z.string().optional(),
  usesClassesAndSections: z.boolean().optional(),
});

const patchSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(2).optional(),
  code: z.string().min(2).optional(),
  description: z.string().optional(),
  usesClassesAndSections: z.boolean().optional(),
  status: z.enum(["active", "archived"]).optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requirePermission(req, "academic_setup", "R");
  if (!auth.ok) return auth.response;
  return ok(await listCourses());
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, "academic_setup", "C");
  if (!auth.ok) return auth.response;
  try {
    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) return fail("VALIDATION_ERROR", "Invalid course.", 400, parsed.error.flatten());
    return ok(await createCourse(parsed.data), 201);
  } catch (err) {
    if (err instanceof ServiceError) return fail(err.code, err.message, err.status);
    return fail("INTERNAL_ERROR", "Failed to create course.", 500);
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requirePermission(req, "academic_setup", "U");
  if (!auth.ok) return auth.response;
  const body = await req.json();
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return fail("VALIDATION_ERROR", "Invalid course update.", 400);
  await connectDB();
  const { id, ...updates } = parsed.data;
  const updated = await CourseModel.findByIdAndUpdate(id, { $set: updates }, { new: true }).lean();
  if (!updated) return fail("NOT_FOUND", "Course not found.", 404);
  return ok(updated);
}

export async function DELETE(req: NextRequest) {
  const auth = await requirePermission(req, "academic_setup", "D");
  if (!auth.ok) return auth.response;
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return fail("VALIDATION_ERROR", "id is required.", 400);
  await connectDB();
  const deleted = await CourseModel.findByIdAndDelete(id).lean();
  if (!deleted) return fail("NOT_FOUND", "Course not found.", 404);
  return ok({ deleted: true });
}
