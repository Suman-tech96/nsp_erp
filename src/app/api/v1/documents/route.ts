import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/db/connection";
import { DocumentModel } from "@/db/models/communication/document.model";
import { ok, fail } from "@/lib/api/response";
import { requirePermission } from "@/lib/rbac/guard";
import { verifySignedDownload } from "@/lib/storage/s3";
import {
  createDocumentRecord,
  listDocumentsForUser,
  resolveStudentContextForUser,
} from "@/modules/shared/document.service";
import { ServiceError } from "@/modules/shared/student.service";

const createSchema = z.object({
  title: z.string().min(2),
  category: z.enum(["study_material", "question_bank", "past_paper", "activity_file", "certificate", "institution_file"]),
  fileName: z.string().min(3),
  fileSizeBytes: z.number().int().min(1),
  mimeType: z.string().min(3),
  externalUrl: z.string().optional(),
  audience: z.enum(["everyone", "normal_students", "course_students", "parents", "teachers"]).default("everyone"),
  targetStudentId: z.string().optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requirePermission(req, "documents", "R");
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(req.url);
    const downloadKey = searchParams.get("download");
    if (downloadKey) {
      const exp = Number(searchParams.get("exp") || 0);
      const sig = searchParams.get("sig") || "";
      if (!verifySignedDownload(downloadKey, exp, sig)) {
        return fail("EXPIRED_LINK", "Signed download link is invalid or expired.", 403);
      }
      await connectDB();
      const doc = await DocumentModel.findOne({ storageKey: downloadKey }).lean();
      if (!doc) return fail("NOT_FOUND", "Document not found.", 404);
      if (
        doc.targetStudentId &&
        auth.user.role !== "admin" &&
        auth.user.role !== "super_admin" &&
        auth.user.role !== "management" &&
        doc.uploadedBy.toString() !== auth.user.id
      ) {
        const { studentId } = await resolveStudentContextForUser(auth.user);
        if (!studentId || doc.targetStudentId.toString() !== studentId) {
          return fail("FORBIDDEN", "This document is restricted to the issued student.", 403);
        }
      }
      if (searchParams.get("redirect") === "1" && doc.externalUrl) {
        return NextResponse.redirect(doc.externalUrl);
      }
      return ok({ verified: true, title: doc.title, fileName: doc.fileName, externalUrl: doc.externalUrl });
    }

    return ok(await listDocumentsForUser(auth.user));
  } catch (err) {
    if (err instanceof ServiceError) return fail(err.code, err.message, err.status);
    return fail("INTERNAL_ERROR", err instanceof Error ? err.message : "Failed to load documents.", 500);
  }
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, "documents", "C");
  if (!auth.ok) return auth.response;
  try {
    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) return fail("VALIDATION_ERROR", "Invalid document.", 400, parsed.error.flatten());
    const item = await createDocumentRecord(parsed.data, {
      id: auth.user.id,
      role: auth.user.role,
      ip: req.headers.get("x-forwarded-for") ?? undefined,
    });
    return ok(item, 201);
  } catch (err) {
    if (err instanceof ServiceError) return fail(err.code, err.message, err.status);
    return fail("INTERNAL_ERROR", "Failed to upload document.", 500);
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requirePermission(req, "documents", "U");
  if (!auth.ok) return auth.response;
  const body = await req.json();
  if (!body?.id) return fail("VALIDATION_ERROR", "id is required.", 400);

  await connectDB();
  const doc = await DocumentModel.findById(body.id);
  if (!doc) return fail("NOT_FOUND", "Document not found.", 404);

  if (auth.user.role === "teacher" && doc.uploadedBy.toString() !== auth.user.id) {
    return fail("FORBIDDEN", "Teachers can only edit their own uploaded documents.", 403);
  }

  if (body.status) {
    const approveAuth = await requirePermission(req, "documents", "A");
    if (!approveAuth.ok) return approveAuth.response;
    doc.status = body.status;
    doc.approvedBy = approveAuth.user.id as unknown as typeof doc.approvedBy;
  }

  if (body.title) doc.title = String(body.title).trim();
  if (body.category) doc.category = body.category;
  if (body.audience) doc.audience = body.audience;
  if (body.targetStudentId !== undefined) {
    doc.targetStudentId = body.targetStudentId
      ? (String(body.targetStudentId).trim() as unknown as typeof doc.targetStudentId)
      : undefined;
  }
  if (doc.category === "certificate" && !doc.targetStudentId) {
    return fail("STUDENT_REQUIRED", "Please select a specific student for this certificate.", 400);
  }
  if (body.fileName) doc.fileName = String(body.fileName).trim();
  if (body.fileSizeBytes) doc.fileSizeBytes = Number(body.fileSizeBytes);
  if (body.mimeType) doc.mimeType = String(body.mimeType);
  if (body.externalUrl) doc.externalUrl = String(body.externalUrl).trim();

  await doc.save();
  return ok(doc);
}

export async function DELETE(req: NextRequest) {
  const auth = await requirePermission(req, "documents", "D");
  if (!auth.ok) return auth.response;
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return fail("VALIDATION_ERROR", "id is required.", 400);
  await connectDB();
  const deleted = await DocumentModel.findByIdAndDelete(id).lean();
  if (!deleted) return fail("NOT_FOUND", "Document not found.", 404);
  return ok({ deleted: true });
}
