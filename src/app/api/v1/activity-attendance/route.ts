import { NextRequest } from "next/server";
import { z } from "zod";
import { ok, fail } from "@/lib/api/response";
import { requirePermission } from "@/lib/rbac/guard";
import {
  editAttendanceRecord,
  listActivityAttendance,
  submitActivityAttendance,
} from "@/modules/activity/activity-attendance.service";
import { ServiceError } from "@/modules/shared/student.service";

const postSchema = z.object({
  activityId: z.string().min(1),
  date: z.string().min(8),
  entries: z
    .array(
      z.object({
        studentId: z.string().min(1),
        status: z.enum(["Present", "Absent", "Late"]),
        remark: z.string().optional(),
      })
    )
    .min(1),
});

const patchSchema = z.object({
  recordId: z.string().min(1),
  action: z.enum(["edit", "approve_edit", "reject_edit"]).default("edit"),
  newStatus: z.enum(["Present", "Absent", "Late", "Excused"]).optional(),
  newRemark: z.string().optional(),
  reason: z.string().optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requirePermission(req, "activity_attendance_remarks", "R");
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(req.url);
    const activityId = searchParams.get("activityId") ?? undefined;
    const date = searchParams.get("date") ?? undefined;
    return ok(await listActivityAttendance({ activityId, date }));
  } catch (err) {
    if (err instanceof ServiceError) return fail(err.code, err.message, err.status);
    return fail("INTERNAL_ERROR", "Failed to load activity attendance.", 500);
  }
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, "activity_attendance_remarks", "C");
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = postSchema.safeParse(body);
    if (!parsed.success) return fail("VALIDATION_ERROR", "Invalid attendance payload.", 400, parsed.error.flatten());
    const result = await submitActivityAttendance(parsed.data, {
      id: auth.user.id,
      role: auth.user.role,
      ip: req.headers.get("x-forwarded-for") ?? undefined,
    });
    return ok(result, 201);
  } catch (err) {
    if (err instanceof ServiceError) return fail(err.code, err.message, err.status);
    return fail("INTERNAL_ERROR", "Failed to submit attendance.", 500);
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requirePermission(req, "activity_attendance_remarks", "U");
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) return fail("VALIDATION_ERROR", "Invalid edit payload.", 400, parsed.error.flatten());
    const result = await editAttendanceRecord(parsed.data, {
      id: auth.user.id,
      role: auth.user.role,
      ip: req.headers.get("x-forwarded-for") ?? undefined,
    });
    return ok(result);
  } catch (err) {
    if (err instanceof ServiceError) return fail(err.code, err.message, err.status);
    return fail("INTERNAL_ERROR", "Failed to edit attendance.", 500);
  }
}
