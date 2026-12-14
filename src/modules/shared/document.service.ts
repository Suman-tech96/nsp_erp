import { connectDB } from "@/db/connection";
import {
  DocumentModel,
  type DocumentCategory,
} from "@/db/models/communication/document.model";
import { StudentModel } from "@/db/models/people/student.model";
import { ParentModel } from "@/db/models/people/parent.model";
import { ParentStudentLinkModel } from "@/db/models/people/parent-student-link.model";
import {
  createSignedDownloadUrl,
  validateDocumentFile,
} from "@/lib/storage/s3";
import { notifyAdminsInApp, notifyStudentAndParentsInApp } from "@/lib/notifications/in-app";
import { recordAudit } from "@/modules/shared/audit.service";
import { ServiceError } from "@/modules/shared/student.service";
import type { StudentType, UserRole } from "@/types/auth";

export async function resolveStudentContextForUser(user: {
  id: string;
  role: UserRole;
  studentTypes: StudentType[];
}): Promise<{ studentId?: string; effectiveTypes: StudentType[] }> {
  let studentId: string | undefined;
  let effectiveTypes = user.studentTypes;

  if (user.role === "normal_student" || user.role === "course_student") {
    const stu = await StudentModel.findOne({ userId: user.id }).select("_id studentTypes").lean();
    if (stu) {
      studentId = stu._id.toString();
      if (stu.studentTypes?.length) effectiveTypes = stu.studentTypes;
    }
  } else if (user.role === "parent") {
    const parent = await ParentModel.findOne({ userId: user.id }).select("_id").lean();
    if (parent) {
      const link = await ParentStudentLinkModel.findOne({ parentId: parent._id, status: "verified" })
        .select("studentId")
        .lean();
      if (link?.studentId) {
        studentId = link.studentId.toString();
        const stu = await StudentModel.findById(link.studentId).select("studentTypes").lean();
        if (stu?.studentTypes?.length) effectiveTypes = stu.studentTypes;
      }
    }
  }

  return { studentId, effectiveTypes };
}

export async function listDocumentsForUser(user: {
  id: string;
  role: UserRole;
  studentTypes: StudentType[];
}) {
  await connectDB();

  let docs;
  if (user.role === "admin" || user.role === "super_admin" || user.role === "management") {
    docs = await DocumentModel.find()
      .populate({ path: "targetStudentId", select: "name studentIdCode", strictPopulate: false })
      .sort({ createdAt: -1 })
      .lean();
  } else {
    const audiences: string[] = ["everyone"];
    if (user.role === "teacher") audiences.push("teachers");
    if (user.role === "parent") audiences.push("parents");

    const { studentId, effectiveTypes } = await resolveStudentContextForUser(user);

    if (effectiveTypes.includes("normal")) audiences.push("normal_students");
    if (effectiveTypes.includes("course")) audiences.push("course_students");

    const publishedFilters: Record<string, unknown>[] = [
      {
        status: "Published",
        audience: { $in: audiences },
        $or: [{ targetStudentId: { $exists: false } }, { targetStudentId: null }],
      },
    ];

    if (studentId) {
      publishedFilters.push({
        status: "Published",
        targetStudentId: studentId,
      });
    }

    docs = await DocumentModel.find({
      $or: [{ uploadedBy: user.id }, ...publishedFilters],
    })
      .populate({ path: "targetStudentId", select: "name studentIdCode", strictPopulate: false })
      .sort({ createdAt: -1 })
      .lean();
  }

  return docs.map((d) => ({
    ...d,
    signedDownload: createSignedDownloadUrl(d.storageKey, 300),
  }));
}

export async function createDocumentRecord(
  input: {
    title: string;
    category: DocumentCategory;
    fileName: string;
    fileSizeBytes: number;
    mimeType: string;
    externalUrl?: string;
    audience: "everyone" | "normal_students" | "course_students" | "parents" | "teachers";
    targetStudentId?: string;
  },
  actor: { id: string; role: UserRole; ip?: string }
) {
  await connectDB();

  if (input.category === "certificate" && !input.targetStudentId?.trim()) {
    throw new ServiceError(
      "STUDENT_REQUIRED",
      "Please select a specific student when issuing a certificate.",
      400
    );
  }

  const check = validateDocumentFile(input.fileName, input.fileSizeBytes);
  if (!check.valid) {
    throw new ServiceError("INVALID_FILE", check.reason || "Invalid file.", 400);
  }

  const isAdmin = actor.role === "admin" || actor.role === "super_admin";
  const storageKey = `docs/${Date.now()}_${input.fileName.replace(/[^a-zA-Z0-9._-]/g, "_")}`;

  const doc = await DocumentModel.create({
    title: input.title.trim(),
    category: input.category,
    fileName: input.fileName.trim(),
    fileSizeBytes: input.fileSizeBytes,
    mimeType: input.mimeType,
    storageKey,
    externalUrl: input.externalUrl?.trim() || undefined,
    audience: input.audience,
    ...(input.targetStudentId?.trim() ? { targetStudentId: input.targetStudentId.trim() } : {}),
    status: isAdmin ? "Published" : "Pending approval",
    uploadedBy: actor.id,
    ...(isAdmin ? { approvedBy: actor.id } : {}),
  });

  if (isAdmin && input.targetStudentId?.trim()) {
    await notifyStudentAndParentsInApp({
      studentId: input.targetStudentId.trim(),
      type: "general",
      title: input.category === "certificate" ? "Certificate Issued" : "Document Shared",
      message: `${input.title.trim()} (${input.fileName.trim()}) has been issued to your account.`,
      includeParents: true,
      meta: { documentId: doc._id.toString() },
    });
  }

  await recordAudit({
    actorId: actor.id,
    actorRole: actor.role,
    action: "document_upload",
    area: "documents",
    targetId: doc._id.toString(),
    details: { fileName: input.fileName, size: input.fileSizeBytes },
    ip: actor.ip,
  });

  if (!isAdmin) {
    await notifyAdminsInApp({
      type: "general",
      title: "Document Pending Approval",
      message: `New upload "${doc.title}" (${doc.fileName}) is awaiting Admin approval.`,
      meta: { documentId: doc._id.toString(), link: "/admin/approvals" },
    });
  }

  return doc;
}
