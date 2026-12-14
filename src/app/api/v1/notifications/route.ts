import { NextRequest } from "next/server";
import { connectDB } from "@/db/connection";
import { NotificationModel } from "@/db/models/communication/notification.model";
import { ok, fail } from "@/lib/api/response";
import { requireAuth } from "@/lib/rbac/guard";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  await connectDB();
  const items = await NotificationModel.find({ userId: auth.user.id, read: false })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();
  return ok(items);
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => ({}));
  await connectDB();

  if (body?.id) {
    const removed = await NotificationModel.findOneAndDelete({
      _id: body.id,
      userId: auth.user.id,
    }).lean();
    if (!removed) return fail("NOT_FOUND", "Notification not found.", 404);
    return ok({ deleted: true, id: body.id });
  }

  await NotificationModel.deleteMany({ userId: auth.user.id });
  return ok({ clearedAll: true });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  const id = new URL(req.url).searchParams.get("id");
  await connectDB();

  if (id) {
    await NotificationModel.findOneAndDelete({ _id: id, userId: auth.user.id });
    return ok({ deleted: true, id });
  }

  await NotificationModel.deleteMany({ userId: auth.user.id });
  return ok({ clearedAll: true });
}
