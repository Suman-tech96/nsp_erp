import { NextRequest } from "next/server";
import { z } from "zod";
import { connectDB } from "@/db/connection";
import { ActivityModel } from "@/db/models/activities/activity.model";
import { ok, fail } from "@/lib/api/response";
import { requirePermission } from "@/lib/rbac/guard";
import {
  createActivity,
  listActivities,
  updateActivity,
} from "@/modules/activity/activity.service";
import { ServiceError } from "@/modules/shared/student.service";

const createSchema = z.object({
  name: z.string().min(2),
  category: z.enum(["Yoga", "Drama", "Dance", "Music", "Art", "Sports", "Other"]),
  description: z.string().optional(),
  capacity: z.number().int().min(1),
  instructorId: z.string().optional(),
});

const patchSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(2).optional(),
  category: z.enum(["Yoga", "Drama", "Dance", "Music", "Art", "Sports", "Other"]).optional(),
  description: z.string().optional(),
  capacity: z.number().int().min(1).optional(),
  instructorId: z.string().nullable().optional(),
  status: z.enum(["active", "archived"]).optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requirePermission(req, "activities_setup", "R");
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const category = searchParams.get("category") ?? undefined;
  const status = searchParams.get("status") ?? undefined;
  const items = await listActivities({ category, status });
  return ok(items);
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, "activities_setup", "C");
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return fail("VALIDATION_ERROR", "Invalid activity payload.", 400, parsed.error.flatten());
    }
    const ip = req.headers.get("x-forwarded-for") ?? undefined;
    const item = await createActivity(parsed.data, {
      id: auth.user.id,
      role: auth.user.role,
      ip,
    });
    return ok(item, 201);
  } catch (err) {
    if (err instanceof ServiceError) return fail(err.code, err.message, err.status);
    return fail("INTERNAL_ERROR", "Failed to create activity.", 500);
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requirePermission(req, "activities_setup", "U");
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return fail("VALIDATION_ERROR", "Invalid activity update.", 400, parsed.error.flatten());
    }
    const { id, ...updates } = parsed.data;
    const ip = req.headers.get("x-forwarded-for") ?? undefined;
    const item = await updateActivity(id, updates, {
      id: auth.user.id,
      role: auth.user.role,
      ip,
    });
    return ok(item);
  } catch (err) {
    if (err instanceof ServiceError) return fail(err.code, err.message, err.status);
    return fail("INTERNAL_ERROR", "Failed to update activity.", 500);
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requirePermission(req, "activities_setup", "D");
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return fail("VALIDATION_ERROR", "id is required.", 400);

  await connectDB();
  const deleted = await ActivityModel.findByIdAndDelete(id).lean();
  if (!deleted) return fail("NOT_FOUND", "Activity not found.", 404);
  return ok({ deleted: true });
}
