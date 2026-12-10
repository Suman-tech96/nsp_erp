import { NextRequest } from "next/server";
import { z } from "zod";
import { connectDB } from "@/db/connection";
import { BatchModel } from "@/db/models/academics/batch.model";
import { ok, fail } from "@/lib/api/response";
import { requirePermission } from "@/lib/rbac/guard";
import { createBatch, listBatches } from "@/modules/academic/course.service";

const createSchema = z.object({
  name: z.string().min(2),
  courseId: z.string().min(1),
  sessionId: z.string().min(1),
  capacity: z.number().int().min(1).optional(),
});

const patchSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(2).optional(),
  capacity: z.number().int().min(1).optional(),
  status: z.enum(["active", "archived"]).optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requirePermission(req, "academic_setup", "R");
  if (!auth.ok) return auth.response;
  const courseId = new URL(req.url).searchParams.get("courseId") ?? undefined;
  return ok(await listBatches(courseId));
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, "academic_setup", "C");
  if (!auth.ok) return auth.response;
  const body = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return fail("VALIDATION_ERROR", "Invalid batch.", 400, parsed.error.flatten());
  return ok(await createBatch(parsed.data), 201);
}

export async function PATCH(req: NextRequest) {
  const auth = await requirePermission(req, "academic_setup", "U");
  if (!auth.ok) return auth.response;
  const body = await req.json();
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return fail("VALIDATION_ERROR", "Invalid batch update.", 400);
  await connectDB();
  const { id, ...updates } = parsed.data;
  const updated = await BatchModel.findByIdAndUpdate(id, { $set: updates }, { new: true }).lean();
  if (!updated) return fail("NOT_FOUND", "Batch not found.", 404);
  return ok(updated);
}

export async function DELETE(req: NextRequest) {
  const auth = await requirePermission(req, "academic_setup", "D");
  if (!auth.ok) return auth.response;
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return fail("VALIDATION_ERROR", "id is required.", 400);
  await connectDB();
  const deleted = await BatchModel.findByIdAndDelete(id).lean();
  if (!deleted) return fail("NOT_FOUND", "Batch not found.", 404);
  return ok({ deleted: true });
}
