import { NextRequest } from "next/server";
import { z } from "zod";
import { connectDB } from "@/db/connection";
import { ScheduleModel } from "@/db/models/daily-work/schedule.model";
import { ActivityModel } from "@/db/models/activities/activity.model";
import { BatchModel } from "@/db/models/academics/batch.model";
import { ClassSectionModel } from "@/db/models/academics/class.model";
import { SubjectModel } from "@/db/models/academics/subject.model";
import { StaffProfileModel } from "@/db/models/people/staff-profile.model";
import { ok, fail } from "@/lib/api/response";
import { requireAuth, requirePermission } from "@/lib/rbac/guard";
import {
  createSchedule,
  listSchedules,
  updateSchedule,
} from "@/modules/activity/schedule.service";
import {
  createAcademicSchedule,
  listAcademicTimetable,
} from "@/modules/academic/timetable.service";
import { ServiceError } from "@/modules/shared/student.service";

const daysEnum = z.enum(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]);

const createSchema = z.object({
  targetType: z.enum(["activity", "academic"]).default("activity"),
  activityId: z.string().optional(),
  batchId: z.string().optional(),
  classId: z.string().optional(),
  subjectId: z.string().optional(),
  staffId: z.string().optional(),
  daysOfWeek: z.array(daysEnum).min(1),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  place: z.string().min(2),
});

const patchSchema = z.object({
  id: z.string().min(1),
  daysOfWeek: z.array(daysEnum).min(1).optional(),
  startTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  endTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  place: z.string().min(2).optional(),
  status: z.enum(["scheduled", "changed", "cancelled"]).optional(),
  changeNote: z.string().optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const activityId = searchParams.get("activityId") ?? undefined;
  const batchId = searchParams.get("batchId") ?? undefined;
  const targetType = searchParams.get("targetType") as "activity" | "academic" | null;

  if (auth.user.role === "normal_student" || auth.user.role === "course_student" || auth.user.role === "parent") {
    await connectDB();
    void ActivityModel;
    void BatchModel;
    void ClassSectionModel;
    void SubjectModel;
    void StaffProfileModel;
    const { StudentModel } = await import("@/db/models/people/student.model");
    const { ActivityAllocationModel } = await import("@/db/models/activities/activity-allocation.model");
    const { CourseEnrollmentModel } = await import("@/db/models/academics/course-enrollment.model");

    const stu = await StudentModel.findOne({ userId: auth.user.id }).select("_id").lean();
    let studentId = stu?._id;
    if (!studentId && auth.user.role === "parent") {
      const { ParentModel } = await import("@/db/models/people/parent.model");
      const { ParentStudentLinkModel } = await import("@/db/models/people/parent-student-link.model");
      const parent = await ParentModel.findOne({ userId: auth.user.id }).select("_id").lean();
      if (parent) {
        const link = await ParentStudentLinkModel.findOne({ parentId: parent._id, status: "verified" })
          .select("studentId")
          .lean();
        if (link?.studentId) studentId = link.studentId;
      }
    }
    if (!studentId) return ok([]);
    const [allocs, enrs] = await Promise.all([
      ActivityAllocationModel.find({ studentId, status: "active" }).select("activityId").lean(),
      CourseEnrollmentModel.find({ studentId, status: "active" }).select("batchId").lean(),
    ]);
    const actIds = allocs.map((a) => a.activityId);
    const batIds = enrs.map((e) => e.batchId);
    const items = await ScheduleModel.find({
      $or: [{ activityId: { $in: actIds } }, { batchId: { $in: batIds } }],
    })
      .populate("activityId", "name category")
      .populate("batchId", "name")
      .populate("classId", "name section")
      .populate("subjectId", "name code")
      .populate("staffId", "name")
      .lean();
    return ok(items);
  }

  if (auth.user.role === "teacher") {
    await connectDB();
    void ActivityModel;
    void BatchModel;
    void ClassSectionModel;
    void SubjectModel;
    const staff = await StaffProfileModel.findOne({ userId: auth.user.id }).select("_id").lean();
    if (!staff) return ok([]);
    const items = await ScheduleModel.find({ staffId: staff._id })
      .populate("activityId", "name category")
      .populate("batchId", "name")
      .populate("classId", "name section")
      .populate("subjectId", "name code")
      .populate("staffId", "name")
      .lean();
    return ok(items);
  }

  if (targetType === "academic") {
    return ok(await listAcademicTimetable({ batchId }));
  }

  const items = await listSchedules({
    activityId,
    targetType: targetType ?? undefined,
  });
  return ok(items);
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, "activities_setup", "C");
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return fail("VALIDATION_ERROR", "Invalid schedule payload.", 400, parsed.error.flatten());
    }
    const ip = req.headers.get("x-forwarded-for") ?? undefined;
    if (parsed.data.targetType === "academic") {
      if (!parsed.data.batchId || !parsed.data.subjectId) {
        return fail("VALIDATION_ERROR", "batchId and subjectId are required for academic timetable.", 400);
      }
      const item = await createAcademicSchedule(
        {
          batchId: parsed.data.batchId,
          classId: parsed.data.classId,
          subjectId: parsed.data.subjectId,
          staffId: parsed.data.staffId,
          daysOfWeek: parsed.data.daysOfWeek,
          startTime: parsed.data.startTime,
          endTime: parsed.data.endTime,
          place: parsed.data.place,
        },
        { id: auth.user.id, role: auth.user.role, ip }
      );
      return ok(item, 201);
    }

    const item = await createSchedule(parsed.data, {
      id: auth.user.id,
      role: auth.user.role,
      ip,
    });
    return ok(item, 201);
  } catch (err) {
    if (err instanceof ServiceError) return fail(err.code, err.message, err.status);
    return fail("INTERNAL_ERROR", "Failed to create schedule.", 500);
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requirePermission(req, "activities_setup", "U");
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return fail("VALIDATION_ERROR", "Invalid schedule update.", 400, parsed.error.flatten());
    }
    const { id, ...updates } = parsed.data;
    const ip = req.headers.get("x-forwarded-for") ?? undefined;
    const item = await updateSchedule(id, updates, {
      id: auth.user.id,
      role: auth.user.role,
      ip,
    });
    return ok(item);
  } catch (err) {
    if (err instanceof ServiceError) return fail(err.code, err.message, err.status);
    return fail("INTERNAL_ERROR", "Failed to update schedule.", 500);
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requirePermission(req, "activities_setup", "D");
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return fail("VALIDATION_ERROR", "id is required.", 400);

  await connectDB();
  const deleted = await ScheduleModel.findByIdAndDelete(id).lean();
  if (!deleted) return fail("NOT_FOUND", "Schedule not found.", 404);
  return ok({ deleted: true });
}
