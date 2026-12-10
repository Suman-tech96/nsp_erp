import { NextRequest } from "next/server";
import { z } from "zod";
import { connectDB } from "@/db/connection";
import { ParticipationRecordModel } from "@/db/models/daily-work/participation-record.model";
import { StudentModel } from "@/db/models/people/student.model";
import { ok, fail } from "@/lib/api/response";
import { requirePermission } from "@/lib/rbac/guard";
import {
  createParticipationRecord,
  listParticipationRecords,
} from "@/modules/activity/participation.service";
import { ServiceError } from "@/modules/shared/student.service";

const createSchema = z.object({
  studentId: z.string().min(1),
  activityId: z.string().min(1),
  remark: z.string().min(2),
  achievement: z.string().optional(),
  certificateTitle: z.string().optional(),
});

const patchSchema = z.object({
  id: z.string().min(1),
  remark: z.string().min(2).optional(),
  achievement: z.string().optional(),
  certificateTitle: z.string().optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requirePermission(req, "activity_attendance_remarks", "R");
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

  const items = await listParticipationRecords({ studentId, activityId });
  return ok(items);
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, "activity_attendance_remarks", "C");
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return fail("VALIDATION_ERROR", "Invalid participation record.", 400, parsed.error.flatten());
    }
    const ip = req.headers.get("x-forwarded-for") ?? undefined;
    const item = await createParticipationRecord(parsed.data, {
      id: auth.user.id,
      role: auth.user.role,
      ip,
    });
    return ok(item, 201);
  } catch (err) {
    if (err instanceof ServiceError) return fail(err.code, err.message, err.status);
    return fail("INTERNAL_ERROR", "Failed to save participation record.", 500);
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requirePermission(req, "activity_attendance_remarks", "U");
  if (!auth.ok) return auth.response;

  const body = await req.json();
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return fail("VALIDATION_ERROR", "Invalid update payload.", 400, parsed.error.flatten());
  }

  await connectDB();
  const { id, ...updates } = parsed.data;
  const updated = await ParticipationRecordModel.findByIdAndUpdate(
    id,
    { $set: updates },
    { new: true }
  ).lean();
  if (!updated) return fail("NOT_FOUND", "Record not found.", 404);
  return ok(updated);
}

export async function DELETE(req: NextRequest) {
  const auth = await requirePermission(req, "activity_attendance_remarks", "U");
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return fail("VALIDATION_ERROR", "id is required.", 400);

  await connectDB();
  const deleted = await ParticipationRecordModel.findByIdAndDelete(id).lean();
  if (!deleted) return fail("NOT_FOUND", "Record not found.", 404);
  return ok({ deleted: true });
}
