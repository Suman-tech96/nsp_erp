import { NextRequest } from "next/server";
import { connectDB } from "@/db/connection";
import { NotificationModel } from "@/db/models/communication/notification.model";
import { ok, fail } from "@/lib/api/response";
import { requireAuth } from "@/lib/rbac/guard";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  await connectDB();
  const items = await NotificationModel.find({ userId: auth.user.id })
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
    const updated = await NotificationModel.findOneAndUpdate(
      { _id: body.id, userId: auth.user.id },
      { $set: { read: true } },
      { new: true }
    ).lean();
    if (!updated) return fail("NOT_FOUND", "Notification not found.", 404);
    return ok(updated);
  }

  await NotificationModel.updateMany({ userId: auth.user.id, read: false }, { $set: { read: true } });
  return ok({ markedAllRead: true });
}
