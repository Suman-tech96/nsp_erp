import { connectDB } from "@/db/connection";
import { ParentQueryModel } from "@/db/models/communication/parent-query.model";
import { ParentModel } from "@/db/models/people/parent.model";
import { ParentStudentLinkModel } from "@/db/models/people/parent-student-link.model";
import { recordAudit } from "@/modules/shared/audit.service";
import { ServiceError } from "@/modules/shared/student.service";
import type { UserRole } from "@/types/auth";

export async function listQueriesForUser(user: { id: string; role: UserRole }) {
  await connectDB();
  const filter: Record<string, unknown> = {};

  if (user.role === "parent") {
    const parent = await ParentModel.findOne({ userId: user.id }).select("_id").lean();
    if (!parent) return [];
    filter.parentId = parent._id;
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
  if (actor.role !== "parent") {
    throw new ServiceError("FORBIDDEN", "Only Parents can submit parent queries.", 403);
  }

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

  const query = await ParentQueryModel.create({
    parentId: parent._id,
    studentId: input.studentId,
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
