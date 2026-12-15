import { connectDB } from "@/db/connection";
import { ParentQueryModel } from "@/db/models/communication/parent-query.model";
import { ParentModel } from "@/db/models/people/parent.model";
import { ParentStudentLinkModel } from "@/db/models/people/parent-student-link.model";
import { StudentModel } from "@/db/models/people/student.model";
import { StaffProfileModel } from "@/db/models/people/staff-profile.model";
import { CourseEnrollmentModel } from "@/db/models/academics/course-enrollment.model";
import { SubjectModel } from "@/db/models/academics/subject.model";
import { ActivityAllocationModel } from "@/db/models/activities/activity-allocation.model";
import { ActivityModel } from "@/db/models/activities/activity.model";
import { ScheduleModel } from "@/db/models/daily-work/schedule.model";
import { TeacherAssignmentModel } from "@/db/models/daily-work/teacher-assignment.model";
import { recordAudit } from "@/modules/shared/audit.service";
import {
  notifyStudentAndParentsInApp,
  notifyUserInApp,
  notifyUsersByRoleInApp,
} from "@/lib/notifications/in-app";
import { ServiceError } from "@/modules/shared/student.service";
import type { UserRole } from "@/types/auth";

export interface AssignedTeacherOption {
  userId: string;
  name: string;
  label: string;
}

export async function listAssignedTeachersForStudent(
  studentId: string
): Promise<AssignedTeacherOption[]> {
  await connectDB();
  void StaffProfileModel;
  void SubjectModel;
  void ActivityModel;

  const [enrollments, allocations] = await Promise.all([
    CourseEnrollmentModel.find({ studentId, status: "active" })
      .select("batchId subjectIds")
      .lean(),
    ActivityAllocationModel.find({ studentId, status: "active" })
      .select("activityId")
      .lean(),
  ]);

  const batchIds = enrollments.map((e) => e.batchId);
  const activityIds = allocations.map((a) => a.activityId);

  const orClauses: Record<string, unknown>[] = [];
  if (batchIds.length > 0) {
    orClauses.push({ targetType: "academic", batchId: { $in: batchIds } });
  }
  if (activityIds.length > 0) {
    orClauses.push({ targetType: "activity", activityId: { $in: activityIds } });
  }

  const map = new Map<string, { name: string; tags: Set<string> }>();

  const collectRow = (row: {
    staffId?: unknown;
    subjectId?: unknown;
    activityId?: unknown;
  }) => {
    const staff = row.staffId as { name?: string; userId?: { toString(): string } } | null;
    const uid = staff?.userId?.toString();
    if (!uid || !staff?.name) return;
    const subName = (row.subjectId as { name?: string } | null)?.name;
    const actName = (row.activityId as { name?: string } | null)?.name;
    const tag = subName || actName || "Assigned";
    if (!map.has(uid)) map.set(uid, { name: staff.name, tags: new Set() });
    map.get(uid)!.tags.add(tag);
  };

  if (orClauses.length > 0) {
    const [assignments, schedules] = await Promise.all([
      TeacherAssignmentModel.find({
        status: "active",
        $or: orClauses,
      })
        .populate("staffId", "name userId")
        .populate("subjectId", "name code")
        .populate("activityId", "name")
        .lean(),
      ScheduleModel.find({
        status: { $ne: "cancelled" },
        $or: orClauses,
      })
        .populate("staffId", "name userId")
        .populate("subjectId", "name code")
        .populate("activityId", "name")
        .lean(),
    ]);

    for (const a of assignments) collectRow(a);
    for (const s of schedules) collectRow(s);
  }

  return Array.from(map.entries()).map(([userId, info]) => ({
    userId,
    name: info.name,
    label: Array.from(info.tags).join(", "),
  }));
}

export async function listQueriesForUser(user: { id: string; role: UserRole }) {
  await connectDB();
  const filter: Record<string, unknown> = {};

  if (user.role === "parent") {
    const parent = await ParentModel.findOne({ userId: user.id }).select("_id").lean();
    if (!parent) return [];
    const links = await ParentStudentLinkModel.find({
      parentId: parent._id,
      status: "verified",
    })
      .select("studentId")
      .lean();
    const childIds = links.map((l) => l.studentId);
    filter.$or = [{ parentId: parent._id }, ...(childIds.length > 0 ? [{ studentId: { $in: childIds } }] : [])];
  } else if (user.role === "normal_student" || user.role === "course_student") {
    const student = await StudentModel.findOne({ userId: user.id }).select("_id").lean();
    if (!student) return [];
    filter.studentId = student._id;
  } else if (user.role === "teacher") {
    filter.recipientRole = "teacher";
    filter.$or = [
      { targetTeacherId: user.id },
      { targetTeacherId: { $exists: false } },
      { targetTeacherId: null },
    ];
  } else if (user.role === "admin") {
    filter.recipientRole = "admin";
  } else if (user.role === "super_admin") {
    filter.recipientRole = "super_admin";
  }

  return ParentQueryModel.find(filter)
    .populate("parentId", "name email")
    .populate("studentId", "name studentIdCode")
    .populate({ path: "targetTeacherId", select: "name", strictPopulate: false })
    .sort({ createdAt: -1 })
    .lean();
}

export async function createParentQuery(
  input: {
    studentId: string;
    recipientRole: "teacher" | "admin" | "super_admin";
    targetTeacherId?: string;
    subject: string;
    message: string;
  },
  actor: { id: string; role: UserRole; ip?: string }
) {
  await connectDB();
  const isStudent = actor.role === "normal_student" || actor.role === "course_student";
  if (actor.role !== "parent" && !isStudent) {
    throw new ServiceError("FORBIDDEN", "Only Parents or Students can submit queries.", 403);
  }

  let parentId: string | undefined;
  let targetStudentId = input.studentId;

  if (actor.role === "parent") {
    const parent = await ParentModel.findOne({ userId: actor.id }).select("_id").lean();
    if (!parent) throw new ServiceError("NOT_FOUND", "Parent profile not found.", 404);

    const link = await ParentStudentLinkModel.findOne({
      parentId: parent._id,
      studentId: input.studentId,
      status: "verified",
    }).lean();
    if (!link) {
      throw new ServiceError("FORBIDDEN", "You can only send queries for verified children.", 403);
    }
    parentId = parent._id.toString();
  } else {
    const student = await StudentModel.findOne({ userId: actor.id }).select("_id").lean();
    if (!student) throw new ServiceError("NOT_FOUND", "Student profile not found.", 404);
    targetStudentId = student._id.toString();
    const link = await ParentStudentLinkModel.findOne({ studentId: student._id, status: "verified" })
      .select("parentId")
      .lean();
    if (link?.parentId) parentId = link.parentId.toString();
  }

  const query = await ParentQueryModel.create({
    ...(parentId ? { parentId } : {}),
    studentId: targetStudentId,
    recipientRole: input.recipientRole,
    ...(input.recipientRole === "teacher" && input.targetTeacherId
      ? { targetTeacherId: input.targetTeacherId }
      : {}),
    subject: input.subject.trim(),
    message: input.message.trim(),
    status: "open",
  });

  await recordAudit({
    actorId: actor.id,
    actorRole: actor.role,
    action: "parent_query_create",
    area: "notices",
    targetId: query._id.toString(),
    ip: actor.ip,
  });

  const stuDoc = await StudentModel.findById(targetStudentId).select("name studentIdCode").lean();
  const fromLabel = stuDoc ? `${stuDoc.name} (${stuDoc.studentIdCode || ""})` : "Student";

  if (input.recipientRole === "teacher" && input.targetTeacherId) {
    await notifyUserInApp({
      userId: input.targetTeacherId,
      type: "general",
      title: "New Query for You",
      message: `${fromLabel} sent a query: "${query.subject}"`,
      meta: { queryId: query._id.toString(), link: "/teacher/queries" },
    });
  } else {
    const targetLink = input.recipientRole === "teacher" ? "/teacher/queries" : "/admin/queries";
    const roleLabel =
      input.recipientRole === "super_admin"
        ? "Super Admin"
        : input.recipientRole === "admin"
          ? "Admin"
          : "Teacher";

    await notifyUsersByRoleInApp([input.recipientRole], {
      type: "general",
      title: `New Query for ${roleLabel}`,
      message: `${fromLabel} sent a query: "${query.subject}"`,
      meta: { queryId: query._id.toString(), link: targetLink },
    });
  }

  return query;
}

export async function replyToQuery(
  id: string,
  reply: string,
  status: "answered" | "closed",
  actor: { id: string; role: UserRole; ip?: string }
) {
  await connectDB();
  if (actor.role !== "teacher" && actor.role !== "admin" && actor.role !== "super_admin") {
    throw new ServiceError("FORBIDDEN", "Only Teachers, Admins, or Super Admins can reply to queries.", 403);
  }

  const existing = await ParentQueryModel.findById(id).lean();
  if (!existing) throw new ServiceError("NOT_FOUND", "Query not found.", 404);
  if (existing.recipientRole !== actor.role) {
    throw new ServiceError("FORBIDDEN", "You can only reply to queries addressed to your role.", 403);
  }
  if (
    actor.role === "teacher" &&
    existing.targetTeacherId &&
    String(existing.targetTeacherId) !== actor.id
  ) {
    throw new ServiceError("FORBIDDEN", "This query is addressed to another teacher.", 403);
  }

  const updated = await ParentQueryModel.findByIdAndUpdate(
    id,
    {
      $set: {
        reply: reply.trim(),
        repliedBy: actor.id,
        repliedAt: new Date(),
        status,
      },
    },
    { new: true }
  ).lean();
  if (!updated) throw new ServiceError("NOT_FOUND", "Query not found.", 404);

  await notifyStudentAndParentsInApp({
    studentId: updated.studentId.toString(),
    type: "general",
    title: `Query Replied: ${updated.subject}`,
    message: `Reply from ${actor.role.replace("_", " ")}: ${updated.reply}`,
    includeParents: true,
    meta: { queryId: updated._id.toString(), link: "/student/queries" },
  });

  return updated;
}
