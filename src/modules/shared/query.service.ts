import { connectDB } from "@/db/connection";
import { ParentQueryModel } from "@/db/models/communication/parent-query.model";
import { ParentModel } from "@/db/models/people/parent.model";
import { ParentStudentLinkModel } from "@/db/models/people/parent-student-link.model";
import { StudentModel } from "@/db/models/people/student.model";
import { recordAudit } from "@/modules/shared/audit.service";
import { notifyAdminsInApp } from "@/lib/notifications/in-app";
import { ServiceError } from "@/modules/shared/student.service";
import type { UserRole } from "@/types/auth";

export async function listQueriesForUser(user: { id: string; role: UserRole }) {
  await connectDB();
  const filter: Record<string, unknown> = {};

  if (user.role === "parent") {
    const parent = await ParentModel.findOne({ userId: user.id }).select("_id").lean();
    if (!parent) return [];
    filter.parentId = parent._id;
  } else if (user.role === "normal_student" || user.role === "course_student") {
    const student = await StudentModel.findOne({ userId: user.id }).select("_id").lean();
    if (!student) return [];
    filter.studentId = student._id;
  } else if (user.role === "teacher") {
    filter.recipientRole = "teacher";
  }

  return ParentQueryModel.find(filter)
    .populate("parentId", "name email")
    .populate("studentId", "name studentIdCode")
    .sort({ createdAt: -1 })
    .lean();
}

export async function createParentQuery(
  input: {
    studentId: string;
    recipientRole: "teacher" | "admin";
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

  if (input.recipientRole === "admin") {
    await notifyAdminsInApp({
      type: "general",
      title: "New Query for Admin",
      message: `New query "${query.subject}" submitted for Admin review.`,
      meta: { queryId: query._id.toString() },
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
    throw new ServiceError("FORBIDDEN", "Only Teachers or Admins can reply to queries.", 403);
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

  return updated;
}
