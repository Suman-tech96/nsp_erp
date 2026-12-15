import { NextRequest } from "next/server";
import { z } from "zod";
import { connectDB } from "@/db/connection";
import { LeaveRequestModel } from "@/db/models/daily-work/leave-request.model";
import { ParentModel } from "@/db/models/people/parent.model";
import { ParentStudentLinkModel } from "@/db/models/people/parent-student-link.model";
import { StudentModel } from "@/db/models/people/student.model";
import { ok, fail } from "@/lib/api/response";
import { requireAuth, requirePermission } from "@/lib/rbac/guard";
import { recordAudit } from "@/modules/shared/audit.service";
import { notifyAdminsInApp, notifyStudentAndParentsInApp } from "@/lib/notifications/in-app";

const createSchema = z.object({
  studentId: z.string().min(1),
  fromDate: z.string().min(8),
  toDate: z.string().min(8),
  reason: z.string().min(3),
});

const patchSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["approved", "rejected"]),
  reviewNote: z.string().optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  await connectDB();
  const filter: Record<string, unknown> = {};

  if (auth.user.role === "parent") {
    const parent = await ParentModel.findOne({ userId: auth.user.id }).select("_id").lean();
    if (!parent) return ok([]);
    const links = await ParentStudentLinkModel.find({
      parentId: parent._id,
      status: "verified",
    })
      .select("studentId")
      .lean();
    const childIds = links.map((l) => l.studentId);
    filter.$or = [{ parentId: parent._id }, ...(childIds.length > 0 ? [{ studentId: { $in: childIds } }] : [])];
  } else if (auth.user.role === "normal_student" || auth.user.role === "course_student") {
    const student = await StudentModel.findOne({ userId: auth.user.id }).select("_id").lean();
    if (!student) return ok([]);
    filter.studentId = student._id;
  }

  const items = await LeaveRequestModel.find(filter)
    .populate("studentId", "name studentIdCode")
    .populate("parentId", "name email")
    .sort({ createdAt: -1 })
    .lean();

  return ok(items);
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;
  const isStudent = auth.user.role === "normal_student" || auth.user.role === "course_student";
  if (auth.user.role !== "parent" && !isStudent && auth.user.role !== "admin" && auth.user.role !== "super_admin") {
    return fail("FORBIDDEN", "Only Parents, Students, or Admins can submit leave requests.", 403);
  }

  const body = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return fail("VALIDATION_ERROR", "Invalid leave request.", 400, parsed.error.flatten());

  await connectDB();
  let parentId: string | undefined;
  let targetStudentId = parsed.data.studentId;

  if (auth.user.role === "parent") {
    const parent = await ParentModel.findOne({ userId: auth.user.id }).select("_id").lean();
    if (!parent) return fail("NOT_FOUND", "Parent profile not found.", 404);
    const link = await ParentStudentLinkModel.findOne({
      parentId: parent._id,
      studentId: parsed.data.studentId,
      status: "verified",
    }).lean();
    if (!link) return fail("FORBIDDEN", "Child is not verified under your account.", 403);
    parentId = parent._id.toString();
  } else if (isStudent) {
    const student = await StudentModel.findOne({ userId: auth.user.id }).select("_id").lean();
    if (!student) return fail("NOT_FOUND", "Student profile not found.", 404);
    targetStudentId = student._id.toString();
  }

  const created = await LeaveRequestModel.create({
    studentId: targetStudentId,
    ...(parentId ? { parentId } : {}),
    requestedBy: auth.user.id,
    fromDate: new Date(parsed.data.fromDate),
    toDate: new Date(parsed.data.toDate),
    reason: parsed.data.reason.trim(),
    status: "pending",
  });

  await recordAudit({
    actorId: auth.user.id,
    actorRole: auth.user.role,
    action: "leave_request_create",
    area: "academic_attendance",
    targetId: created._id.toString(),
    ip: req.headers.get("x-forwarded-for") ?? undefined,
  });

  const stuInfo = await StudentModel.findById(targetStudentId).select("name studentIdCode").lean();
  const stuLabel = stuInfo ? `${stuInfo.name} (${stuInfo.studentIdCode || ""})` : "Student";

  await notifyAdminsInApp({
    type: "general",
    title: "Leave Request Pending Approval",
    message: `${stuLabel} requested leave (${new Date(parsed.data.fromDate).toLocaleDateString("en-GB")} – ${new Date(parsed.data.toDate).toLocaleDateString("en-GB")}): ${parsed.data.reason.trim()}`,
    meta: { leaveId: created._id.toString(), link: "/admin/attendance" },
  });

  return ok(created, 201);
}

export async function PATCH(req: NextRequest) {
  const auth = await requirePermission(req, "academic_attendance", "A");
  if (!auth.ok) return auth.response;

  const body = await req.json();
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return fail("VALIDATION_ERROR", "Invalid leave review.", 400);

  await connectDB();
  const updated = await LeaveRequestModel.findByIdAndUpdate(
    parsed.data.id,
    {
      $set: {
        status: parsed.data.status,
        reviewNote: parsed.data.reviewNote,
        reviewedBy: auth.user.id,
        reviewedAt: new Date(),
      },
    },
    { new: true }
  ).lean();

  if (!updated) return fail("NOT_FOUND", "Leave request not found.", 404);

  const noteText = parsed.data.reviewNote?.trim()
    ? ` Reason: ${parsed.data.reviewNote.trim()}`
    : "";
  await notifyStudentAndParentsInApp({
    studentId: updated.studentId.toString(),
    type: "general",
    title: `Leave Request ${updated.status === "approved" ? "Approved" : "Rejected"}`,
    message: `Your leave request (${new Date(updated.fromDate).toLocaleDateString("en-GB")} – ${new Date(updated.toDate).toLocaleDateString("en-GB")}) was ${updated.status}.${noteText}`,
    includeParents: true,
    meta: { leaveId: updated._id.toString(), link: "/student/leave" },
  });

  return ok(updated);
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  const id = new URL(req.url).searchParams.get("id");
  if (!id) return fail("VALIDATION_ERROR", "id is required.", 400);

  await connectDB();
  const deleted = await LeaveRequestModel.findByIdAndDelete(id).lean();
  if (!deleted) return fail("NOT_FOUND", "Leave request not found.", 404);
  return ok({ deleted: true });
}
