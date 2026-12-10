import { connectDB } from "@/db/connection";
import { AttendanceSessionModel } from "@/db/models/daily-work/attendance-session.model";
import {
  AttendanceRecordModel,
  type AttendanceStatus,
} from "@/db/models/daily-work/attendance-record.model";
import { LeaveRequestModel } from "@/db/models/daily-work/leave-request.model";
import { BatchModel } from "@/db/models/academics/batch.model";
import { SubjectModel } from "@/db/models/academics/subject.model";
import { TeacherAssignmentModel } from "@/db/models/daily-work/teacher-assignment.model";
import { ScheduleModel } from "@/db/models/daily-work/schedule.model";
import { StaffProfileModel } from "@/db/models/people/staff-profile.model";
import { StudentModel } from "@/db/models/people/student.model";
import { InstitutionSettingModel } from "@/db/models/system/institution-setting.model";
import { dispatchAbsenceAlerts } from "@/lib/notifications/dispatcher";
import { recordAudit } from "@/modules/shared/audit.service";
import { ServiceError } from "@/modules/shared/student.service";
import {
  assertValidAttendanceDate,
  normalizeUtcDate,
} from "@/modules/activity/activity-attendance.service";

export async function listAcademicAttendance(params: { batchId?: string; subjectId?: string; date?: string }) {
  await connectDB();
  const filter: Record<string, unknown> = { mode: "academic" };
  if (params.batchId) filter.batchId = params.batchId;
  if (params.subjectId) filter.subjectId = params.subjectId;
  if (params.date) filter.date = normalizeUtcDate(params.date);

  const sessions = await AttendanceSessionModel.find(filter)
    .populate("batchId", "name")
    .populate("subjectId", "name code")
    .sort({ date: -1 })
    .limit(20)
    .lean();

  if (sessions.length === 0) return [];
  const sessionIds = sessions.map((s) => s._id);
  const records = await AttendanceRecordModel.find({ sessionId: { $in: sessionIds } })
    .populate("studentId", "name studentIdCode")
    .lean();

  return sessions.map((s) => ({
    ...s,
    records: records.filter((r) => String(r.sessionId) === String(s._id)),
  }));
}

export async function submitAcademicAttendance(
  input: {
    batchId: string;
    subjectId?: string;
    date: string;
    entries: Array<{ studentId: string; status: AttendanceStatus; remark?: string }>;
  },
  actor: { id: string; role: string; ip?: string }
) {
  await connectDB();
  const normDate = normalizeUtcDate(input.date);
  await assertValidAttendanceDate(normDate);

  const [batch, subject] = await Promise.all([
    BatchModel.findById(input.batchId).lean(),
    input.subjectId ? SubjectModel.findById(input.subjectId).lean() : Promise.resolve(null),
  ]);
  if (!batch) throw new ServiceError("NOT_FOUND", "Batch not found.", 404);

  if (actor.role === "teacher") {
    const staff = await StaffProfileModel.findOne({ userId: actor.id }).select("_id").lean();
    const matchOr = [{ batchId: input.batchId }, ...(input.subjectId ? [{ subjectId: input.subjectId }] : [])];
    const [assigned, scheduled] = staff
      ? await Promise.all([
          TeacherAssignmentModel.findOne({
            staffId: staff._id,
            targetType: "academic",
            status: "active",
            $or: matchOr,
          }).lean(),
          ScheduleModel.findOne({
            staffId: staff._id,
            targetType: "academic",
            status: { $ne: "cancelled" },
            $or: matchOr,
          }).lean(),
        ])
      : [null, null];
    if (!assigned && !scheduled) {
      throw new ServiceError("UNASSIGNED_GROUP", "You are not assigned to this batch/subject.", 403);
    }
  }

  // Block wrong-type students (activity-only students cannot have academic attendance)
  const studentDocs = await StudentModel.find({
    _id: { $in: input.entries.map((e) => e.studentId) },
  })
    .select("studentTypes")
    .lean();
  for (const s of studentDocs) {
    if (!s.studentTypes.includes("course")) {
      throw new ServiceError(
        "WRONG_STUDENT_TYPE",
        "Academic attendance cannot be marked for a Normal-only student.",
        403
      );
    }
  }

  const existing = await AttendanceSessionModel.findOne({
    mode: "academic",
    batchId: input.batchId,
    ...(input.subjectId ? { subjectId: input.subjectId } : {}),
    date: normDate,
  }).lean();
  if (existing) {
    throw new ServiceError("DUPLICATE_SESSION", "Attendance for this class & date is already submitted.", 409);
  }

  // Workflow 10: Approved leave shows Excused automatically
  const approvedLeaves = await LeaveRequestModel.find({
    studentId: { $in: input.entries.map((e) => e.studentId) },
    status: "approved",
    fromDate: { $lte: normDate },
    toDate: { $gte: normDate },
  })
    .select("studentId")
    .lean();

  const excusedSet = new Set(approvedLeaves.map((l) => String(l.studentId)));

  const session = await AttendanceSessionModel.create({
    mode: "academic",
    date: normDate,
    batchId: input.batchId,
    ...(input.subjectId ? { subjectId: input.subjectId } : {}),
    submittedBy: actor.id,
    submittedAt: new Date(),
  });

  const finalEntries = input.entries.map((e) => ({
    studentId: e.studentId,
    status: excusedSet.has(e.studentId) ? ("Excused" as const) : e.status,
    remark: e.remark?.trim() || undefined,
  }));

  const docs = finalEntries.map((e) => ({
    sessionId: session._id,
    studentId: e.studentId,
    mode: "academic" as const,
    date: normDate,
    batchId: input.batchId,
    ...(input.subjectId ? { subjectId: input.subjectId } : {}),
    status: e.status,
    remark: e.remark,
  }));

  const created = await AttendanceRecordModel.insertMany(docs);

  // Skips Excused automatically inside dispatchAbsenceAlerts
  void dispatchAbsenceAlerts(
    finalEntries.map((e) => ({
      studentId: e.studentId,
      status: e.status,
      date: normDate,
      label: subject?.name || batch.name,
    }))
  );

  await recordAudit({
    actorId: actor.id,
    actorRole: actor.role,
    action: "academic_attendance_submit",
    area: "academic_attendance",
    targetId: session._id.toString(),
    details: { count: created.length, date: input.date },
    ip: actor.ip,
  });

  return { session, count: created.length };
}

export async function getStudentAttendanceSummary(studentId: string) {
  await connectDB();
  const [records, settings] = await Promise.all([
    AttendanceRecordModel.find({ studentId })
      .populate("activityId", "name")
      .populate("subjectId", "name code")
      .sort({ date: -1 })
      .lean(),
    InstitutionSettingModel.findOne().lean(),
  ]);

  const threshold = settings?.lowAttendanceThreshold ?? 75;
  const counted = records.filter((r) => r.status !== "Excused");
  const attended = counted.filter((r) => r.status === "Present" || r.status === "Late").length;
  const percentage = counted.length > 0 ? Math.round((attended / counted.length) * 100) : 100;

  // Monthly breakdown
  const monthlyMap = new Map<string, { total: number; attended: number }>();
  for (const r of counted) {
    const key = new Date(r.date).toISOString().slice(0, 7);
    const cur = monthlyMap.get(key) ?? { total: 0, attended: 0 };
    cur.total++;
    if (r.status === "Present" || r.status === "Late") cur.attended++;
    monthlyMap.set(key, cur);
  }

  // Subject / Activity breakdown
  const groupMap = new Map<string, { label: string; total: number; attended: number }>();
  for (const r of counted) {
    const sub = r.subjectId as unknown as { name?: string };
    const act = r.activityId as unknown as { name?: string };
    const label = sub?.name || act?.name || (r.mode === "academic" ? "Academic" : "Activity");
    const cur = groupMap.get(label) ?? { label, total: 0, attended: 0 };
    cur.total++;
    if (r.status === "Present" || r.status === "Late") cur.attended++;
    groupMap.set(label, cur);
  }

  return {
    totalSessions: records.length,
    countedSessions: counted.length,
    attendedSessions: attended,
    percentage,
    threshold,
    lowAttendanceFlag: counted.length > 0 && percentage < threshold,
    monthly: Array.from(monthlyMap.entries()).map(([month, v]) => ({
      month,
      ...v,
      percentage: Math.round((v.attended / v.total) * 100),
    })),
    byGroup: Array.from(groupMap.values()).map((g) => ({
      ...g,
      percentage: Math.round((g.attended / g.total) * 100),
    })),
    recent: records.slice(0, 30),
  };
}
