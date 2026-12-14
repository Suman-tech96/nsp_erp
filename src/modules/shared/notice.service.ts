import { connectDB } from "@/db/connection";
import {
  NoticeModel,
  type NoticeAudience,
  type NoticeCategory,
  type NoticeStatus,
} from "@/db/models/communication/notice.model";
import { recordAudit } from "@/modules/shared/audit.service";
import { notifyAdminsInApp } from "@/lib/notifications/in-app";
import { ServiceError } from "@/modules/shared/student.service";
import type { StudentType, UserRole } from "@/types/auth";

export async function listNoticesForUser(user: {
  id: string;
  role: UserRole;
  studentTypes: StudentType[];
}) {
  await connectDB();

  if (user.role === "admin" || user.role === "super_admin" || user.role === "management") {
    return NoticeModel.find().sort({ createdAt: -1 }).lean();
  }

  const audiences: NoticeAudience[] = ["everyone"];
  if (user.role === "teacher") audiences.push("teachers", "staff");
  if (user.role === "parent") audiences.push("parents");
  if (user.role === "normal_student" || user.role === "course_student") {
    if (user.studentTypes.includes("normal")) audiences.push("normal_students");
    if (user.studentTypes.includes("course")) audiences.push("course_students");
  }

  return NoticeModel.find({
    $or: [
      { createdBy: user.id },
      { status: "Active", audience: { $in: audiences } },
    ],
  })
    .sort({ createdAt: -1 })
    .lean();
}

export async function createNotice(
  input: {
    title: string;
    body: string;
    category: NoticeCategory;
    audience: NoticeAudience;
    publishAt?: string;
    submitForApproval?: boolean;
  },
  actor: { id: string; role: UserRole; ip?: string }
) {
  await connectDB();

  if (input.publishAt && new Date(input.publishAt).getTime() < Date.now() - 60_000) {
    throw new ServiceError("PAST_DATE", "Notice publish date cannot be in the past.", 400);
  }

  const isAdmin = actor.role === "admin" || actor.role === "super_admin";
  let status: NoticeStatus = "Draft";
  if (isAdmin) {
    status = input.publishAt ? "Scheduled" : "Active";
  } else if (input.submitForApproval) {
    status = "Pending approval";
  }

  const notice = await NoticeModel.create({
    title: input.title.trim(),
    body: input.body.trim(),
    category: input.category,
    audience: input.audience,
    status,
    ...(input.publishAt ? { publishAt: new Date(input.publishAt) } : {}),
    createdBy: actor.id,
    ...(isAdmin ? { approvedBy: actor.id } : {}),
  });

  await recordAudit({
    actorId: actor.id,
    actorRole: actor.role,
    action: "notice_create",
    area: "notices",
    targetId: notice._id.toString(),
    details: { status, audience: input.audience },
    ip: actor.ip,
  });

  if (status === "Pending approval") {
    await notifyAdminsInApp({
      type: "notice",
      title: "Notice Pending Approval",
      message: `Notice "${notice.title}" was submitted for Admin approval.`,
      meta: { noticeId: notice._id.toString(), link: "/admin/notices" },
    });
  }

  return notice;
}

export async function updateNoticeStatus(
  id: string,
  action: "approve" | "publish" | "archive" | "mark_read",
  actor: { id: string; role: UserRole; ip?: string }
) {
  await connectDB();
  const notice = await NoticeModel.findById(id);
  if (!notice) throw new ServiceError("NOT_FOUND", "Notice not found.", 404);

  if (action === "mark_read") {
    const already = notice.readBy.some((r) => String(r.userId) === actor.id);
    if (!already) {
      notice.readBy.push({
        userId: actor.id as unknown as typeof notice.readBy[0]["userId"],
        readAt: new Date(),
      });
      await notice.save();
    }
    return notice;
  }

  if (actor.role !== "admin" && actor.role !== "super_admin") {
    throw new ServiceError("FORBIDDEN", "Only Admin can approve, publish, or archive notices.", 403);
  }

  if (action === "approve" || action === "publish") {
    notice.status = "Active";
    notice.approvedBy = actor.id as unknown as typeof notice.approvedBy;
  } else if (action === "archive") {
    notice.status = "Archived";
  }
  await notice.save();

  await recordAudit({
    actorId: actor.id,
    actorRole: actor.role,
    action: `notice_${action}`,
    area: "notices",
    targetId: id,
    ip: actor.ip,
  });

  return notice;
}
