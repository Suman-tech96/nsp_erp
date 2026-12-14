import { connectDB } from "@/db/connection";
import { AttendanceSessionModel } from "@/db/models/daily-work/attendance-session.model";
import {
  AttendanceRecordModel,
  type AttendanceStatus,
} from "@/db/models/daily-work/attendance-record.model";
import { ActivityModel } from "@/db/models/activities/activity.model";
import { TeacherAssignmentModel } from "@/db/models/daily-work/teacher-assignment.model";
import { StaffProfileModel } from "@/db/models/people/staff-profile.model";
import { HolidayModel } from "@/db/models/system/holiday.model";
import { InstitutionSettingModel } from "@/db/models/system/institution-setting.model";
import { dispatchAbsenceAlerts } from "@/lib/notifications/dispatcher";
import { recordAudit } from "@/modules/shared/audit.service";
import { notifyAdminsInApp } from "@/lib/notifications/in-app";
import { ServiceError } from "@/modules/shared/student.service";

export function normalizeUtcDate(dateStr: string): Date {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) {
    throw new ServiceError("INVALID_DATE", "Invalid attendance date.", 400);
  }
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

export async function assertValidAttendanceDate(normDate: Date) {
  const now = new Date();
  const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  if (normDate.getTime() > todayUtc.getTime()) {
    throw new ServiceError("FUTURE_DATE_BLOCKED", "Cannot mark attendance for a future date.", 400);
  }

  const holiday = await HolidayModel.findOne({ date: normDate }).lean();
  if (holiday) {
    throw new ServiceError("HOLIDAY_BLOCKED", `Date is marked as a holiday: ${holiday.title}.`, 400);
  }
}

export async function listActivityAttendance(params: { activityId?: string; date?: string }) {
  await connectDB();
  const filter: Record<string, unknown> = { mode: "activity" };
  if (params.activityId) filter.activityId = params.activityId;
  if (params.date) filter.date = normalizeUtcDate(params.date);

  const sessions = await AttendanceSessionModel.find(filter)
    .populate("activityId", "name category")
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

export async function submitActivityAttendance(
  input: {
    activityId: string;
    date: string;
    entries: Array<{ studentId: string; status: "Present" | "Absent" | "Late"; remark?: string }>;
  },
  actor: { id: string; role: string; ip?: string }
) {
  await connectDB();
  const normDate = normalizeUtcDate(input.date);
  await assertValidAttendanceDate(normDate);

  const activity = await ActivityModel.findById(input.activityId).lean();
  if (!activity) throw new ServiceError("NOT_FOUND", "Activity not found.", 404);

  if (actor.role === "teacher") {
    const staff = await StaffProfileModel.findOne({ userId: actor.id }).select("_id").lean();
    const assigned = staff
      ? await TeacherAssignmentModel.findOne({
          staffId: staff._id,
          activityId: input.activityId,
          status: "active",
        }).lean()
      : null;
    if (!assigned) {
      throw new ServiceError("UNASSIGNED_GROUP", "You are not assigned to this activity.", 403);
    }
  }

  const existing = await AttendanceSessionModel.findOne({
    mode: "activity",
    activityId: input.activityId,
    date: normDate,
  }).lean();
  if (existing) {
    throw new ServiceError("DUPLICATE_SESSION", "Attendance for this activity & date is already submitted.", 409);
  }

  const session = await AttendanceSessionModel.create({
    mode: "activity",
    date: normDate,
    activityId: input.activityId,
    submittedBy: actor.id,
    submittedAt: new Date(),
  });

  const docs = input.entries.map((e) => ({
    sessionId: session._id,
    studentId: e.studentId,
    mode: "activity" as const,
    date: normDate,
    activityId: input.activityId,
    status: e.status,
    remark: e.remark?.trim() || undefined,
  }));

  const created = await AttendanceRecordModel.insertMany(docs);

  void dispatchAbsenceAlerts(
    input.entries.map((e) => ({
      studentId: e.studentId,
      status: e.status,
      date: normDate,
      label: activity.name,
    }))
  );

  await recordAudit({
    actorId: actor.id,
    actorRole: actor.role,
    action: "activity_attendance_submit",
    area: "activity_attendance_remarks",
    targetId: session._id.toString(),
    details: { count: created.length, date: input.date },
    ip: actor.ip,
  });

  return { session, count: created.length };
}

export async function editAttendanceRecord(
  input: {
    recordId: string;
    action: "edit" | "approve_edit" | "reject_edit";
    newStatus?: AttendanceStatus;
    newRemark?: string;
    reason?: string;
  },
  actor: { id: string; role: string; ip?: string }
) {
  await connectDB();
  const record = await AttendanceRecordModel.findById(input.recordId);
  if (!record) throw new ServiceError("NOT_FOUND", "Attendance record not found.", 404);

  if (input.action === "approve_edit" || input.action === "reject_edit") {
    if (actor.role !== "admin" && actor.role !== "super_admin") {
      throw new ServiceError("FORBIDDEN", "Only Admin can approve or reject attendance edits.", 403);
    }
    if (!record.pendingEdit) {
      throw new ServiceError("NO_PENDING_EDIT", "No pending edit found on this record.", 400);
    }

    if (input.action === "approve_edit") {
      record.changeHistory.push({
        oldStatus: record.status,
        newStatus: record.pendingEdit.requestedStatus,
        reason: record.pendingEdit.reason,
        changedBy: record.pendingEdit.requestedBy,
        changedAt: record.pendingEdit.requestedAt,
        approvedBy: actor.id as unknown as typeof record.changeHistory[0]["approvedBy"],
        approvedAt: new Date(),
      });
      record.status = record.pendingEdit.requestedStatus;
      if (record.pendingEdit.requestedRemark !== undefined) {
        record.remark = record.pendingEdit.requestedRemark;
      }
    }
    record.pendingEdit = undefined;
    await record.save();

    await recordAudit({
      actorId: actor.id,
      actorRole: actor.role,
      action: `attendance_${input.action}`,
      area: record.mode === "activity" ? "activity_attendance_remarks" : "academic_attendance",
      targetId: record._id.toString(),
      ip: actor.ip,
    });
    return { status: "resolved", record };
  }

  // Edit request
  if (!input.newStatus) throw new ServiceError("VALIDATION_ERROR", "newStatus is required.", 400);
  const session = await AttendanceSessionModel.findById(record.sessionId).lean();
  const settings = await InstitutionSettingModel.findOne().lean();
  const lockHours = settings?.attendanceEditLockHours ?? 24;
  const hoursElapsed = session
    ? (Date.now() - new Date(session.submittedAt).getTime()) / (1000 * 60 * 60)
    : 999;

  if (hoursElapsed > lockHours && actor.role === "teacher") {
    if (!input.reason?.trim()) {
      throw new ServiceError("REASON_REQUIRED", "Changes after 24 hours require a reason for Admin approval.", 400);
    }
    record.pendingEdit = {
      requestedStatus: input.newStatus,
      requestedRemark: input.newRemark,
      reason: input.reason.trim(),
      requestedBy: actor.id as unknown as typeof record.changeHistory[0]["changedBy"],
      requestedAt: new Date(),
    };
    await record.save();
    await notifyAdminsInApp({
      type: "general",
      title: "Attendance Edit Pending Approval",
      message: `A 24h+ attendance edit (${record.status} → ${input.newStatus}) was requested and awaits Admin approval.`,
      meta: { recordId: record._id.toString(), link: "/admin/attendance" },
    });
    return { status: "pending_approval", record };
  }

  record.changeHistory.push({
    oldStatus: record.status,
    newStatus: input.newStatus,
    reason: input.reason?.trim() || "Updated within edit window",
    changedBy: actor.id as unknown as typeof record.changeHistory[0]["changedBy"],
    changedAt: new Date(),
  });
  record.status = input.newStatus;
  if (input.newRemark !== undefined) record.remark = input.newRemark;
  await record.save();

  return { status: "updated", record };
}
