import { connectDB } from "@/db/connection";
import { ScheduleModel, type DayOfWeek } from "@/db/models/daily-work/schedule.model";
import { ActivityAllocationModel } from "@/db/models/activities/activity-allocation.model";
import { ActivityModel } from "@/db/models/activities/activity.model";
import { notifyStudentAndParentsInApp } from "@/lib/notifications/in-app";
import { recordAudit } from "@/modules/shared/audit.service";
import { ServiceError } from "@/modules/shared/student.service";

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function schedulesOverlap(
  a: { daysOfWeek: string[]; startTime: string; endTime: string },
  b: { daysOfWeek: string[]; startTime: string; endTime: string }
): boolean {
  const sharedDay = a.daysOfWeek.some((d) => b.daysOfWeek.includes(d));
  if (!sharedDay) return false;
  const aStart = toMinutes(a.startTime);
  const aEnd = toMinutes(a.endTime);
  const bStart = toMinutes(b.startTime);
  const bEnd = toMinutes(b.endTime);
  return aStart < bEnd && bStart < aEnd;
}

export async function listSchedules(params?: { activityId?: string; targetType?: "activity" | "academic" }) {
  await connectDB();
  const filter: Record<string, unknown> = {};
  if (params?.activityId) filter.activityId = params.activityId;
  if (params?.targetType) filter.targetType = params.targetType;

  return ScheduleModel.find(filter)
    .populate("activityId", "name category")
    .populate("staffId", "name employeeCode")
    .sort({ createdAt: -1 })
    .lean();
}

export async function createSchedule(
  input: {
    targetType: "activity" | "academic";
    activityId?: string;
    staffId?: string;
    daysOfWeek: DayOfWeek[];
    startTime: string;
    endTime: string;
    place: string;
  },
  actor: { id: string; role: string; ip?: string }
) {
  await connectDB();
  if (toMinutes(input.startTime) >= toMinutes(input.endTime)) {
    throw new ServiceError("INVALID_TIME", "End time must be after start time.", 400);
  }

  const schedule = await ScheduleModel.create({
    targetType: input.targetType,
    ...(input.activityId ? { activityId: input.activityId } : {}),
    ...(input.staffId ? { staffId: input.staffId } : {}),
    daysOfWeek: input.daysOfWeek,
    startTime: input.startTime,
    endTime: input.endTime,
    place: input.place.trim(),
    status: "scheduled",
  });

  await recordAudit({
    actorId: actor.id,
    actorRole: actor.role,
    action: "schedule_create",
    area: "activities_setup",
    targetId: schedule._id.toString(),
    ip: actor.ip,
  });

  return schedule;
}

export async function updateSchedule(
  id: string,
  updates: {
    daysOfWeek?: DayOfWeek[];
    startTime?: string;
    endTime?: string;
    place?: string;
    status?: "scheduled" | "changed" | "cancelled";
    changeNote?: string;
  },
  actor: { id: string; role: string; ip?: string }
) {
  await connectDB();
  const schedule = await ScheduleModel.findById(id);
  if (!schedule) throw new ServiceError("NOT_FOUND", "Schedule not found.", 404);

  if (updates.daysOfWeek) schedule.daysOfWeek = updates.daysOfWeek;
  if (updates.startTime) schedule.startTime = updates.startTime;
  if (updates.endTime) schedule.endTime = updates.endTime;
  if (updates.place) schedule.place = updates.place.trim();
  if (updates.status) schedule.status = updates.status;
  if (updates.changeNote !== undefined) schedule.changeNote = updates.changeNote;

  await schedule.save();

  // FR-014: Notify allocated students & parents in-app on change/cancellation
  if (schedule.activityId && (updates.status === "changed" || updates.status === "cancelled")) {
    const activity = await ActivityModel.findById(schedule.activityId).lean();
    const allocs = await ActivityAllocationModel.find({
      activityId: schedule.activityId,
      status: "active",
    })
      .populate("studentId", "_id name")
      .lean();

    for (const alloc of allocs) {
      const stu = alloc.studentId as unknown as { _id?: { toString(): string }; name?: string };
      if (stu?._id) {
        await notifyStudentAndParentsInApp({
          studentId: stu._id.toString(),
          type: "schedule_change",
          title: `Schedule ${updates.status?.toUpperCase()}: ${activity?.name || "Activity"}`,
          message: `Schedule for ${activity?.name} has been ${updates.status}. Place: ${schedule.place}, Time: ${schedule.startTime}-${schedule.endTime} (${schedule.daysOfWeek.join(", ")}). ${schedule.changeNote || ""}`,
          includeParents: true,
          meta: { scheduleId: id },
        });
      }
    }
  }

  await recordAudit({
    actorId: actor.id,
    actorRole: actor.role,
    action: "schedule_update",
    area: "activities_setup",
    targetId: id,
    details: { status: schedule.status },
    ip: actor.ip,
  });

  return schedule;
}
