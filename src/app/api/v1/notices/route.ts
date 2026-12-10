import { NextRequest } from "next/server";
import { z } from "zod";
import { connectDB } from "@/db/connection";
import { NoticeModel } from "@/db/models/communication/notice.model";
import { ok, fail } from "@/lib/api/response";
import { requirePermission } from "@/lib/rbac/guard";
import {
  createNotice,
  listNoticesForUser,
  updateNoticeStatus,
} from "@/modules/shared/notice.service";
import { ServiceError } from "@/modules/shared/student.service";

const createSchema = z.object({
  title: z.string().min(2),
  body: z.string().min(3),
  category: z.enum(["General", "Activity", "Class test", "Exam", "Holiday", "Meeting", "Academic", "Administrative"]).default("General"),
  audience: z.enum(["everyone", "normal_students", "course_students", "parents", "teachers", "staff"]).default("everyone"),
  publishAt: z.string().optional(),
  submitForApproval: z.boolean().optional(),
});

const patchSchema = z.object({
  id: z.string().min(1),
  action: z.enum(["approve", "publish", "archive", "mark_read"]),
});

export async function GET(req: NextRequest) {
  const auth = await requirePermission(req, "notices", "R");
  if (!auth.ok) return auth.response;
  return ok(await listNoticesForUser(auth.user));
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, "notices", "C");
  if (!auth.ok) return auth.response;
  try {
    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) return fail("VALIDATION_ERROR", "Invalid notice.", 400, parsed.error.flatten());
    const item = await createNotice(parsed.data, {
      id: auth.user.id,
      role: auth.user.role,
      ip: req.headers.get("x-forwarded-for") ?? undefined,
    });
    return ok(item, 201);
  } catch (err) {
    if (err instanceof ServiceError) return fail(err.code, err.message, err.status);
    return fail("INTERNAL_ERROR", "Failed to create notice.", 500);
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requirePermission(req, "notices", "R");
  if (!auth.ok) return auth.response;
  try {
    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) return fail("VALIDATION_ERROR", "Invalid notice action.", 400);
    const updated = await updateNoticeStatus(parsed.data.id, parsed.data.action, {
      id: auth.user.id,
      role: auth.user.role,
      ip: req.headers.get("x-forwarded-for") ?? undefined,
    });
    return ok(updated);
  } catch (err) {
    if (err instanceof ServiceError) return fail(err.code, err.message, err.status);
    return fail("INTERNAL_ERROR", "Failed to update notice.", 500);
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requirePermission(req, "notices", "D");
  if (!auth.ok) return auth.response;
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return fail("VALIDATION_ERROR", "id is required.", 400);
  await connectDB();
  const deleted = await NoticeModel.findByIdAndDelete(id).lean();
  if (!deleted) return fail("NOT_FOUND", "Notice not found.", 404);
  return ok({ deleted: true });
}
