import { NextRequest } from "next/server";
import { z } from "zod";
import { connectDB } from "@/db/connection";
import { ClassSectionModel } from "@/db/models/academics/class.model";
import { ok, fail } from "@/lib/api/response";
import { requirePermission } from "@/lib/rbac/guard";
import { createClassSection, listClasses } from "@/modules/academic/course.service";

const createSchema = z.object({
  name: z.string().min(1),
  section: z.string().optional(),
  batchId: z.string().min(1),
});

const patchSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).optional(),
  section: z.string().optional(),
  status: z.enum(["active", "archived"]).optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requirePermission(req, "academic_setup", "R");
  if (!auth.ok) return auth.response;
  const batchId = new URL(req.url).searchParams.get("batchId") ?? undefined;
  return ok(await listClasses(batchId));
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, "academic_setup", "C");
  if (!auth.ok) return auth.response;
  const body = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return fail("VALIDATION_ERROR", "Invalid class/section.", 400, parsed.error.flatten());
  return ok(await createClassSection(parsed.data), 201);
}

export async function PATCH(req: NextRequest) {
  const auth = await requirePermission(req, "academic_setup", "U");
  if (!auth.ok) return auth.response;
  const body = await req.json();
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return fail("VALIDATION_ERROR", "Invalid class update.", 400);
  await connectDB();
  const { id, ...updates } = parsed.data;
  const updated = await ClassSectionModel.findByIdAndUpdate(id, { $set: updates }, { new: true }).lean();
  if (!updated) return fail("NOT_FOUND", "Class not found.", 404);
  return ok(updated);
}

export async function DELETE(req: NextRequest) {
  const auth = await requirePermission(req, "academic_setup", "D");
  if (!auth.ok) return auth.response;
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return fail("VALIDATION_ERROR", "id is required.", 400);
  await connectDB();
  const deleted = await ClassSectionModel.findByIdAndDelete(id).lean();
  if (!deleted) return fail("NOT_FOUND", "Class not found.", 404);
  return ok({ deleted: true });
}
