import { NextRequest } from "next/server";
import { ok, fail } from "@/lib/api/response";
import { requireAuth } from "@/lib/rbac/guard";
import { validateDocumentFile } from "@/lib/storage/s3";
import {
  isCloudinaryConfigured,
  uploadBufferToCloudinary,
} from "@/lib/storage/cloudinary";

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  try {
    if (!isCloudinaryConfigured()) {
      return fail(
        "STORAGE_NOT_CONFIGURED",
        "Cloudinary is not configured. Please set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in .env.local.",
        503
      );
    }

    const formData = await req.formData();
    const file = formData.get("file");
    const folder = String(formData.get("folder") || "documents").trim();

    if (!(file instanceof File)) {
      return fail("VALIDATION_ERROR", "Please select a PDF, JPG, or PNG file to upload.", 400);
    }

    const check = validateDocumentFile(file.name, file.size);
    if (!check.valid) {
      return fail("INVALID_FILE", check.reason || "Invalid file.", 400);
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const uploaded = await uploadBufferToCloudinary({
      buffer,
      fileName: file.name,
      mimeType: file.type || "application/octet-stream",
      subFolder: folder,
    });

    return ok(
      {
        provider: "cloudinary",
        url: uploaded.url,
        publicId: uploaded.publicId,
        resourceType: uploaded.resourceType,
        fileName: file.name,
        fileSizeBytes: uploaded.bytes,
        mimeType: file.type || (uploaded.resourceType === "raw" ? "application/pdf" : "image/jpeg"),
      },
      201
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to upload file to Cloudinary.";
    return fail("UPLOAD_FAILED", message, 500);
  }
}
