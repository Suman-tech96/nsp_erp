import { NextRequest } from "next/server";
import { z } from "zod";
import { connectDB } from "@/db/connection";
import { ParentStudentLinkModel } from "@/db/models/people/parent-student-link.model";
import { ok, fail } from "@/lib/api/response";
import { requireAuth, requirePermission } from "@/lib/rbac/guard";
import { requestParentLink, verifyParentLink } from "@/modules/shared/parent.service";
import { ServiceError } from "@/modules/shared/student.service";

const requestSchema = z.object({
  parentEmail: z.string().email().optional(),
  parentId: z.string().optional(),
  studentIdCode: z.string().min(3),
  relation: z.enum(["father", "mother", "guardian"]),
  consent: z
    .object({
      version: z.string().default("v1.0"),
      method: z.enum(["web_checkbox", "signed_form", "email_otp"]).default("web_checkbox"),
    })
    .optional(),
});

const verifySchema = z.object({
  linkId: z.string().min(1),
  decision: z.enum(["verified", "rejected"]),
  rejectionReason: z.string().optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requirePermission(req, "students_parent_links", "R");
  if (!auth.ok) return auth.response;

  await connectDB();
  const links = await ParentStudentLinkModel.find()
    .populate("parentId", "name email mobile")
    .populate("studentId", "name studentIdCode email isMinor guardianConsent")
    .sort({ createdAt: -1 })
    .lean();

  return ok(links);
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;
  if (auth.user.role !== "parent" && auth.user.role !== "admin") {
    return fail("FORBIDDEN", "Only Parents or Admins can request child links.", 403);
  }

  try {
    const body = await req.json();
    const parsed = requestSchema.safeParse(body);
    if (!parsed.success) {
      return fail("VALIDATION_ERROR", "Invalid link request.", 400, parsed.error.flatten());
    }
    const ip = req.headers.get("x-forwarded-for") ?? undefined;
    const link = await requestParentLink(parsed.data, {
      id: auth.user.id,
      role: auth.user.role,
      ip,
    });
    return ok(link, 201);
  } catch (err) {
    if (err instanceof ServiceError) {
      return fail(err.code, err.message, err.status);
    }
    return fail("INTERNAL_ERROR", "Failed to request parent link.", 500);
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requirePermission(req, "students_parent_links", "A");
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return fail("VALIDATION_ERROR", "Invalid verification payload.", 400, parsed.error.flatten());
    }
    const ip = req.headers.get("x-forwarded-for") ?? undefined;
    const updated = await verifyParentLink(
      parsed.data.linkId,
      parsed.data.decision,
      parsed.data.rejectionReason,
      { id: auth.user.id, role: auth.user.role, ip }
    );
    return ok(updated);
  } catch (err) {
    if (err instanceof ServiceError) {
      return fail(err.code, err.message, err.status);
    }
    return fail("INTERNAL_ERROR", "Failed to verify parent link.", 500);
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requirePermission(req, "students_parent_links", "D");
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return fail("VALIDATION_ERROR", "id is required.", 400);

  await connectDB();
  const deleted = await ParentStudentLinkModel.findByIdAndDelete(id).lean();
  if (!deleted) return fail("NOT_FOUND", "Parent link not found.", 404);
  return ok({ deleted: true });
}
