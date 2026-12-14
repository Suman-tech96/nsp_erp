import { NextRequest } from "next/server";
import { z } from "zod";
import { connectDB } from "@/db/connection";
import { TeacherAssignmentModel } from "@/db/models/daily-work/teacher-assignment.model";
import { ActivityModel } from "@/db/models/activities/activity.model";
import { ScheduleModel } from "@/db/models/daily-work/schedule.model";
import { StaffProfileModel } from "@/db/models/people/staff-profile.model";
import { ok, fail } from "@/lib/api/response";
import { requireAuth, requirePermission } from "@/lib/rbac/guard";
import { schedulesOverlap } from "@/modules/activity/schedule.service";
import { recordAudit } from "@/modules/shared/audit.service";

const createSchema = z.object({
  staffId: z.string().min(1),
  targetType: z.enum(["activity", "academic"]).default("activity"),
  activityId: z.string().optional(),
  courseId: z.string().optional(),
  batchId: z.string().optional(),
  classId: z.string().optional(),
  subjectId: z.string().optional(),
  startDate: z.string(),
  endDate: z.string().optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  await connectDB();
  const filter: Record<string, unknown> = {};
  let teacherStaffId: string | null = null;
  if (auth.user.role === "teacher") {
    const staff = await StaffProfileModel.findOne({ userId: auth.user.id }).select("_id").lean();
    if (!staff) return ok([]);
    teacherStaffId = staff._id.toString();
    filter.staffId = staff._id;
  }

  const items = await TeacherAssignmentModel.find(filter)
    .populate("staffId", "name employeeCode email")
    .populate("activityId", "name category capacity")
    .populate("courseId", "name code")
    .populate("batchId", "name")
    .populate("classId", "name section")
    .populate("subjectId", "name code")
    .sort({ createdAt: -1 })
    .lean();

  // Also include classes/activities assigned via Timetable / Schedules
  const schedFilter: Record<string, unknown> = { status: { $ne: "cancelled" } };
  if (teacherStaffId) {
    schedFilter.staffId = teacherStaffId;
  } else {
    schedFilter.staffId = { $exists: true, $ne: null };
  }

  const schedules = await ScheduleModel.find(schedFilter)
    .populate("staffId", "name employeeCode email")
    .populate("activityId", "name category capacity")
    .populate("batchId", "name")
    .populate("classId", "name section")
    .populate("subjectId", "name code")
    .sort({ createdAt: -1 })
    .lean();

  const existingKeys = new Set(
    items.map((a) => {
      const sid = (a.staffId as unknown as { _id?: { toString(): string } })?._id?.toString() || "";
      const aid = (a.activityId as unknown as { _id?: { toString(): string } })?._id?.toString() || "";
      const bid = (a.batchId as unknown as { _id?: { toString(): string } })?._id?.toString() || "";
      const subId = (a.subjectId as unknown as { _id?: { toString(): string } })?._id?.toString() || "";
      return `${sid}:${aid}:${bid}:${subId}`;
    })
  );

  const scheduleEntries = schedules
    .filter((s) => {
      const sid = (s.staffId as unknown as { _id?: { toString(): string } })?._id?.toString() || "";
      const aid = (s.activityId as unknown as { _id?: { toString(): string } })?._id?.toString() || "";
      const bid = (s.batchId as unknown as { _id?: { toString(): string } })?._id?.toString() || "";
      const subId = (s.subjectId as unknown as { _id?: { toString(): string } })?._id?.toString() || "";
      return !existingKeys.has(`${sid}:${aid}:${bid}:${subId}`);
    })
    .map((s) => ({
      _id: `sched_${s._id.toString()}`,
      targetType: s.targetType || (s.activityId ? "activity" : "academic"),
      staffId: s.staffId,
      activityId: s.activityId,
      batchId: s.batchId,
      classId: s.classId,
      subjectId: s.subjectId,
      scheduleInfo: {
        daysOfWeek: s.daysOfWeek,
        startTime: s.startTime,
        endTime: s.endTime,
        place: s.place,
      },
      startDate: s.createdAt,
      status: s.status || "active",
    }));

  return ok([...items, ...scheduleEntries]);
}

export async function POST(req: NextRequest) {
  // Teacher cannot self-assign (Section 9 Test Matrix): requires activities_setup C
  const auth = await requirePermission(req, "activities_setup", "C");
  if (!auth.ok) return auth.response;

  const body = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return fail("VALIDATION_ERROR", "Invalid teacher assignment.", 400, parsed.error.flatten());
  }

  await connectDB();
  const staff = await StaffProfileModel.findById(parsed.data.staffId).lean();
  if (!staff || staff.status !== "active") {
    return fail("NOT_FOUND", "Active staff profile not found.", 404);
  }

  if (parsed.data.targetType === "activity" && parsed.data.activityId) {
    const dup = await TeacherAssignmentModel.findOne({
      staffId: parsed.data.staffId,
      activityId: parsed.data.activityId,
      status: "active",
    }).lean();
    if (dup) {
      return fail("CONFLICT", "Instructor is already assigned to this activity.", 409);
    }

    // Time clash check against instructor's other active activity schedules
    const targetSchedules = await ScheduleModel.find({
      activityId: parsed.data.activityId,
      status: { $ne: "cancelled" },
    }).lean();

    if (targetSchedules.length > 0) {
      const otherAssignments = await TeacherAssignmentModel.find({
        staffId: parsed.data.staffId,
        targetType: "activity",
        status: "active",
      })
        .select("activityId")
        .lean();

      const otherIds = otherAssignments.map((a) => a.activityId).filter(Boolean);
      if (otherIds.length > 0) {
        const otherSchedules = await ScheduleModel.find({
          activityId: { $in: otherIds },
          status: { $ne: "cancelled" },
        }).lean();

        for (const ts of targetSchedules) {
          for (const os of otherSchedules) {
            if (schedulesOverlap(ts, os)) {
              return fail(
                "TIME_CLASH",
                `Instructor time clash on ${ts.daysOfWeek.join("/")} (${ts.startTime}-${ts.endTime}).`,
                409
              );
            }
          }
        }
      }
    }

    await ActivityModel.findByIdAndUpdate(parsed.data.activityId, {
      $set: { instructorId: parsed.data.staffId },
    });
  }

  const assignment = await TeacherAssignmentModel.create({
    staffId: parsed.data.staffId,
    targetType: parsed.data.targetType,
    ...(parsed.data.activityId ? { activityId: parsed.data.activityId } : {}),
    ...(parsed.data.courseId ? { courseId: parsed.data.courseId } : {}),
    ...(parsed.data.batchId ? { batchId: parsed.data.batchId } : {}),
    ...(parsed.data.classId ? { classId: parsed.data.classId } : {}),
    ...(parsed.data.subjectId ? { subjectId: parsed.data.subjectId } : {}),
    startDate: new Date(parsed.data.startDate),
    ...(parsed.data.endDate ? { endDate: new Date(parsed.data.endDate) } : {}),
    status: "active",
    assignedBy: auth.user.id,
  });

  await recordAudit({
    actorId: auth.user.id,
    actorRole: auth.user.role,
    action: "teacher_assign",
    area: "activities_setup",
    targetId: assignment._id.toString(),
    ip: req.headers.get("x-forwarded-for") ?? undefined,
  });

  return ok(assignment, 201);
}

export async function PATCH(req: NextRequest) {
  const auth = await requirePermission(req, "activities_setup", "U");
  if (!auth.ok) return auth.response;

  const body = await req.json();
  const id = body?.id;
  if (!id) return fail("VALIDATION_ERROR", "id is required.", 400);

  await connectDB();
  const updated = await TeacherAssignmentModel.findByIdAndUpdate(
    id,
    { $set: { status: "ended", endDate: new Date() } },
    { new: true }
  ).lean();
  if (!updated) return fail("NOT_FOUND", "Assignment not found.", 404);
  return ok(updated);
}

export async function DELETE(req: NextRequest) {
  const auth = await requirePermission(req, "activities_setup", "D");
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return fail("VALIDATION_ERROR", "id is required.", 400);

  await connectDB();
  const deleted = await TeacherAssignmentModel.findByIdAndDelete(id).lean();
  if (!deleted) return fail("NOT_FOUND", "Assignment not found.", 404);
  return ok({ deleted: true });
}
