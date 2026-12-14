import { connectDB } from "@/db/connection";
import { ActivityModel } from "@/db/models/activities/activity.model";
import { ActivityAllocationModel } from "@/db/models/activities/activity-allocation.model";
import { ScheduleModel } from "@/db/models/daily-work/schedule.model";
import { StudentModel } from "@/db/models/people/student.model";
import { notifyStudentAndParentsInApp } from "@/lib/notifications/in-app";
import { recordAudit } from "@/modules/shared/audit.service";
import { ServiceError } from "@/modules/shared/student.service";
import { schedulesOverlap } from "@/modules/activity/schedule.service";

export async function listActivityAllocations(params?: { studentId?: string; activityId?: string }) {
  await connectDB();
  const filter: Record<string, unknown> = {};
  if (params?.studentId) filter.studentId = params.studentId;
  if (params?.activityId) filter.activityId = params.activityId;

  return ActivityAllocationModel.find(filter)
    .populate("studentId", "name studentIdCode email studentTypes")
    .populate("activityId", "name category capacity")
    .sort({ createdAt: -1 })
    .lean();
}

export async function allocateStudentToActivity(
  input: {
    studentId: string;
    activityId: string;
    startDate: string;
    endDate?: string;
  },
  actor: { id: string; role: string; ip?: string }
) {
  await connectDB();

  const [student, activity] = await Promise.all([
    StudentModel.findById(input.studentId),
    ActivityModel.findById(input.activityId),
  ]);

  if (!student) throw new ServiceError("NOT_FOUND", "Student not found.", 404);
  if (!activity || activity.status !== "active") {
    throw new ServiceError("NOT_FOUND", "Active activity not found.", 404);
  }

  // SRS Section 2: Server blocks wrong-type actions
  if (student.admissionStatus !== "approved" || student.accountStatus !== "active") {
    throw new ServiceError("STUDENT_INACTIVE", "Student must be approved and active.", 400);
  }
  if (!student.studentTypes.includes("normal")) {
    throw new ServiceError(
      "WRONG_STUDENT_TYPE",
      "Only Normal (or Dual-type) students can be allocated to activities.",
      403
    );
  }

  // Duplicate check
  const dup = await ActivityAllocationModel.findOne({
    studentId: student._id,
    activityId: activity._id,
    status: "active",
  }).lean();
  if (dup) {
    throw new ServiceError("DUPLICATE_ALLOCATION", "Student is already allocated to this activity.", 409);
  }

  // Capacity check (FR-012 / Workflow 5)
  const activeCount = await ActivityAllocationModel.countDocuments({
    activityId: activity._id,
    status: "active",
  });
  if (activeCount >= activity.capacity) {
    throw new ServiceError("CAPACITY_FULL", `${activity.name} has reached its capacity (${activity.capacity}).`, 409);
  }

  // Timing clash check (FR-013)
  const targetSchedules = await ScheduleModel.find({
    activityId: activity._id,
    status: { $ne: "cancelled" },
  }).lean();

  if (targetSchedules.length > 0) {
    const existingAllocs = await ActivityAllocationModel.find({
      studentId: student._id,
      status: "active",
    })
      .select("activityId")
      .lean();

    const otherActivityIds = existingAllocs.map((a) => a.activityId);
    if (otherActivityIds.length > 0) {
      const otherSchedules = await ScheduleModel.find({
        activityId: { $in: otherActivityIds },
        status: { $ne: "cancelled" },
      }).lean();

      for (const ts of targetSchedules) {
        for (const os of otherSchedules) {
          if (schedulesOverlap(ts, os)) {
            throw new ServiceError(
              "TIME_CLASH",
              `Schedule clash detected on ${ts.daysOfWeek.join("/")} (${ts.startTime}-${ts.endTime}).`,
              409
            );
          }
        }
      }
    }
  }

  const allocation = await ActivityAllocationModel.create({
    studentId: student._id,
    activityId: activity._id,
    startDate: new Date(input.startDate),
    ...(input.endDate ? { endDate: new Date(input.endDate) } : {}),
    status: "active",
    allocatedBy: actor.id,
  });

  await notifyStudentAndParentsInApp({
    studentId: student._id.toString(),
    type: "general",
    title: `Activity Allocated: ${activity.name}`,
    message: `Hello ${student.name}, you have been allocated to ${activity.name} (${activity.category}) starting ${new Date(input.startDate).toLocaleDateString("en-GB")}.`,
    includeParents: true,
    meta: { activityId: activity._id.toString() },
  });

  await recordAudit({
    actorId: actor.id,
    actorRole: actor.role,
    action: "activity_allocate",
    area: "activities_setup",
    targetId: allocation._id.toString(),
    details: { studentId: student._id.toString(), activityId: activity._id.toString() },
    ip: actor.ip,
  });

  return allocation;
}

export async function endActivityAllocation(
  id: string,
  actor: { id: string; role: string; ip?: string }
) {
  await connectDB();
  const alloc = await ActivityAllocationModel.findById(id);
  if (!alloc) throw new ServiceError("NOT_FOUND", "Allocation not found.", 404);

  alloc.status = "ended";
  alloc.endDate = new Date();
  await alloc.save();

  await recordAudit({
    actorId: actor.id,
    actorRole: actor.role,
    action: "activity_allocation_end",
    area: "activities_setup",
    targetId: id,
    ip: actor.ip,
  });

  return alloc;
}
