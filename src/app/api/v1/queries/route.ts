import { NextRequest } from "next/server";
import { z } from "zod";
import { connectDB } from "@/db/connection";
import { ParentQueryModel } from "@/db/models/communication/parent-query.model";
import { ok, fail } from "@/lib/api/response";
import { requireAuth } from "@/lib/rbac/guard";
import {
  createParentQuery,
  listAssignedTeachersForStudent,
  listQueriesForUser,
  replyToQuery,
} from "@/modules/shared/query.service";
import { ServiceError } from "@/modules/shared/student.service";

const createSchema = z.object({
  studentId: z.string().min(1),
  recipientRole: z.enum(["teacher", "admin", "super_admin"]).default("teacher"),
  targetTeacherId: z.string().optional(),
  subject: z.string().min(2),
  message: z.string().min(3),
});

const patchSchema = z.object({
  id: z.string().min(1),
  reply: z.string().min(2),
  status: z.enum(["answered", "closed"]).default("answered"),
});

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  const teachersFor = new URL(req.url).searchParams.get("teachersFor");
  if (teachersFor) {
    return ok(await listAssignedTeachersForStudent(teachersFor));
  }

  return ok(await listQueriesForUser(auth.user));
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;
  try {
    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) return fail("VALIDATION_ERROR", "Invalid query.", 400, parsed.error.flatten());
    const item = await createParentQuery(parsed.data, {
      id: auth.user.id,
      role: auth.user.role,
      ip: req.headers.get("x-forwarded-for") ?? undefined,
    });
    return ok(item, 201);
  } catch (err) {
    if (err instanceof ServiceError) return fail(err.code, err.message, err.status);
    return fail("INTERNAL_ERROR", "Failed to submit query.", 500);
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;
  try {
    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) return fail("VALIDATION_ERROR", "Invalid reply.", 400);
    const updated = await replyToQuery(parsed.data.id, parsed.data.reply, parsed.data.status, {
      id: auth.user.id,
      role: auth.user.role,
      ip: req.headers.get("x-forwarded-for") ?? undefined,
    });
    return ok(updated);
  } catch (err) {
    if (err instanceof ServiceError) return fail(err.code, err.message, err.status);
    return fail("INTERNAL_ERROR", "Failed to reply.", 500);
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return fail("VALIDATION_ERROR", "id is required.", 400);
  await connectDB();
  await ParentQueryModel.findByIdAndDelete(id);
  return ok({ deleted: true });
}
