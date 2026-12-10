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
});

export async function GET(req: NextRequest) {
  const auth = await requirePermission(req, "documents", "R");
  if (!auth.ok) return auth.response;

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
    if (searchParams.get("redirect") === "1" && doc.externalUrl) {
      return NextResponse.redirect(doc.externalUrl);
    }
    return ok({ verified: true, title: doc.title, fileName: doc.fileName, externalUrl: doc.externalUrl });
  }

  return ok(await listDocumentsForUser(auth.user));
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
  const auth = await requirePermission(req, "documents", "A");
  if (!auth.ok) return auth.response;
  const body = await req.json();
  if (!body?.id || !body?.status) return fail("VALIDATION_ERROR", "id and status required.", 400);
  await connectDB();
  const updated = await DocumentModel.findByIdAndUpdate(
    body.id,
    { $set: { status: body.status, approvedBy: auth.user.id } },
    { new: true }
  ).lean();
  if (!updated) return fail("NOT_FOUND", "Document not found.", 404);
  return ok(updated);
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
