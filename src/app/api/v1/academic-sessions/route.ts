import { NextRequest } from "next/server";
import { z } from "zod";
import { connectDB } from "@/db/connection";
import { AcademicSessionModel } from "@/db/models/academics/academic-session.model";
import { ok, fail } from "@/lib/api/response";
import { requirePermission } from "@/lib/rbac/guard";
import { createSession, listSessions, updateSession } from "@/modules/academic/session.service";
import { ServiceError } from "@/modules/shared/student.service";

const createSchema = z.object({
  name: z.string().min(2),
  startDate: z.string(),
  endDate: z.string(),
});

const patchSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(2).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  status: z.enum(["active", "closed"]).optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requirePermission(req, "academic_setup", "R");
  if (!auth.ok) return auth.response;
  return ok(await listSessions());
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, "academic_setup", "C");
  if (!auth.ok) return auth.response;
  try {
    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) return fail("VALIDATION_ERROR", "Invalid session.", 400, parsed.error.flatten());
    const item = await createSession(parsed.data, {
      id: auth.user.id,
      role: auth.user.role,
      ip: req.headers.get("x-forwarded-for") ?? undefined,
    });
    return ok(item, 201);
  } catch (err) {
    if (err instanceof ServiceError) return fail(err.code, err.message, err.status);
    return fail("INTERNAL_ERROR", "Failed to create session.", 500);
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requirePermission(req, "academic_setup", "U");
  if (!auth.ok) return auth.response;
  try {
    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) return fail("VALIDATION_ERROR", "Invalid update.", 400);
    const { id, ...updates } = parsed.data;
    const item = await updateSession(id, updates, {
      id: auth.user.id,
      role: auth.user.role,
      ip: req.headers.get("x-forwarded-for") ?? undefined,
    });
    return ok(item);
  } catch (err) {
    if (err instanceof ServiceError) return fail(err.code, err.message, err.status);
    return fail("INTERNAL_ERROR", "Failed to update session.", 500);
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requirePermission(req, "academic_setup", "D");
  if (!auth.ok) return auth.response;
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return fail("VALIDATION_ERROR", "id is required.", 400);
  await connectDB();
  const deleted = await AcademicSessionModel.findByIdAndDelete(id).lean();
  if (!deleted) return fail("NOT_FOUND", "Session not found.", 404);
  return ok({ deleted: true });
}
