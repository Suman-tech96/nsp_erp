import { connectDB } from "@/db/connection";
import {
  DocumentModel,
  type DocumentCategory,
} from "@/db/models/communication/document.model";
import {
  createSignedDownloadUrl,
  validateDocumentFile,
} from "@/lib/storage/s3";
import { recordAudit } from "@/modules/shared/audit.service";
import { ServiceError } from "@/modules/shared/student.service";
import type { StudentType, UserRole } from "@/types/auth";

export async function listDocumentsForUser(user: {
  id: string;
  role: UserRole;
  studentTypes: StudentType[];
}) {
  await connectDB();

  let docs;
  if (user.role === "admin" || user.role === "super_admin" || user.role === "management") {
    docs = await DocumentModel.find().sort({ createdAt: -1 }).lean();
  } else {
    const audiences: string[] = ["everyone"];
    if (user.role === "teacher") audiences.push("teachers");
    if (user.role === "parent") audiences.push("parents");
    if (user.role === "normal_student" || user.role === "course_student") {
      if (user.studentTypes.includes("normal")) audiences.push("normal_students");
      if (user.studentTypes.includes("course")) audiences.push("course_students");
    }
    docs = await DocumentModel.find({
      $or: [
        { uploadedBy: user.id },
        { status: "Published", audience: { $in: audiences } },
      ],
    })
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
  },
  actor: { id: string; role: UserRole; ip?: string }
) {
  await connectDB();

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
    status: isAdmin ? "Published" : "Pending approval",
    uploadedBy: actor.id,
    ...(isAdmin ? { approvedBy: actor.id } : {}),
  });

  await recordAudit({
    actorId: actor.id,
    actorRole: actor.role,
    action: "document_upload",
    area: "documents",
    targetId: doc._id.toString(),
    details: { fileName: input.fileName, size: input.fileSizeBytes },
    ip: actor.ip,
  });

  return doc;
}
