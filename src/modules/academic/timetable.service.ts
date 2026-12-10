import { connectDB } from "@/db/connection";
import { ScheduleModel, type DayOfWeek } from "@/db/models/daily-work/schedule.model";
import { schedulesOverlap } from "@/modules/activity/schedule.service";
import { recordAudit } from "@/modules/shared/audit.service";
import { ServiceError } from "@/modules/shared/student.service";

export async function listAcademicTimetable(params?: { batchId?: string; staffId?: string }) {
  await connectDB();
  const filter: Record<string, unknown> = { targetType: "academic" };
  if (params?.batchId) filter.batchId = params.batchId;
  if (params?.staffId) filter.staffId = params.staffId;

  return ScheduleModel.find(filter)
    .populate("batchId", "name")
    .populate("classId", "name section")
    .populate("subjectId", "name code")
    .populate("staffId", "name employeeCode")
    .sort({ startTime: 1 })
    .lean();
}

export async function createAcademicSchedule(
  input: {
    batchId: string;
    classId?: string;
    subjectId: string;
    staffId?: string;
    daysOfWeek: DayOfWeek[];
    startTime: string;
    endTime: string;
    place: string; // Room / Hall
  },
  actor: { id: string; role: string; ip?: string }
) {
  await connectDB();

  const existingSchedules = await ScheduleModel.find({
    status: { $ne: "cancelled" },
  }).lean();

  const placeLower = input.place.trim().toLowerCase();

  for (const s of existingSchedules) {
    if (!schedulesOverlap(input, s)) continue;

    // Room clash check (FR-018)
    if (s.place.trim().toLowerCase() === placeLower) {
      throw new ServiceError(
        "ROOM_CLASH",
        `Room '${input.place}' is already booked on ${input.daysOfWeek.join("/")} (${s.startTime}-${s.endTime}).`,
        409
      );
    }

    // Teacher clash check (FR-018)
    if (input.staffId && s.staffId && String(s.staffId) === input.staffId) {
      throw new ServiceError(
        "TEACHER_CLASH",
        `Selected teacher already has a class/session at ${s.startTime}-${s.endTime}.`,
        409
      );
    }
  }

  const created = await ScheduleModel.create({
    targetType: "academic",
    batchId: input.batchId,
    ...(input.classId ? { classId: input.classId } : {}),
    subjectId: input.subjectId,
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
    action: "academic_timetable_create",
    area: "academic_setup",
    targetId: created._id.toString(),
    ip: actor.ip,
  });

  return created;
}
