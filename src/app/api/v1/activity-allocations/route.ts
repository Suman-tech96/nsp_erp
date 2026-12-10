import { NextRequest } from "next/server";
import { z } from "zod";
import { connectDB } from "@/db/connection";
import { ActivityAllocationModel } from "@/db/models/activities/activity-allocation.model";
import { StudentModel } from "@/db/models/people/student.model";
import { ok, fail } from "@/lib/api/response";
import { requirePermission } from "@/lib/rbac/guard";
import {
  allocateStudentToActivity,
  endActivityAllocation,
  listActivityAllocations,
} from "@/modules/activity/allocation.service";
import { ServiceError } from "@/modules/shared/student.service";

const createSchema = z.object({
  studentId: z.string().min(1),
  activityId: z.string().min(1),
  startDate: z.string(),
  endDate: z.string().optional(),
});

const patchSchema = z.object({
  id: z.string().min(1),
  action: z.literal("end"),
});

export async function GET(req: NextRequest) {
  const auth = await requirePermission(req, "activities_setup", "R");
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  let studentId = searchParams.get("studentId") ?? undefined;
  const activityId = searchParams.get("activityId") ?? undefined;

  if (auth.user.role === "normal_student" || auth.user.role === "course_student") {
    await connectDB();
    const stu = await StudentModel.findOne({ userId: auth.user.id }).select("_id").lean();
    if (!stu) return ok([]);
    studentId = stu._id.toString();
  }

  const items = await listActivityAllocations({ studentId, activityId });
  return ok(items);
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, "activities_setup", "C");
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return fail("VALIDATION_ERROR", "Invalid allocation payload.", 400, parsed.error.flatten());
    }
    const ip = req.headers.get("x-forwarded-for") ?? undefined;
    const item = await allocateStudentToActivity(parsed.data, {
      id: auth.user.id,
      role: auth.user.role,
      ip,
    });
    return ok(item, 201);
  } catch (err) {
    if (err instanceof ServiceError) return fail(err.code, err.message, err.status);
    return fail("INTERNAL_ERROR", "Failed to allocate student.", 500);
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requirePermission(req, "activities_setup", "U");
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return fail("VALIDATION_ERROR", "Invalid allocation update.", 400, parsed.error.flatten());
    }
    const ip = req.headers.get("x-forwarded-for") ?? undefined;
    const item = await endActivityAllocation(parsed.data.id, {
      id: auth.user.id,
      role: auth.user.role,
      ip,
    });
    return ok(item);
  } catch (err) {
    if (err instanceof ServiceError) return fail(err.code, err.message, err.status);
    return fail("INTERNAL_ERROR", "Failed to update allocation.", 500);
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requirePermission(req, "activities_setup", "D");
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return fail("VALIDATION_ERROR", "id is required.", 400);

  await connectDB();
  const deleted = await ActivityAllocationModel.findByIdAndDelete(id).lean();
  if (!deleted) return fail("NOT_FOUND", "Allocation not found.", 404);
  return ok({ deleted: true });
}
