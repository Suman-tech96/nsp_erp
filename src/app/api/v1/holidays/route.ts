import { NextRequest } from "next/server";
import { z } from "zod";
import { connectDB } from "@/db/connection";
import { HolidayModel } from "@/db/models/system/holiday.model";
import { NoticeModel } from "@/db/models/communication/notice.model";
import { NotificationModel } from "@/db/models/communication/notification.model";
import { UserModel } from "@/db/models/access/user.model";
import { ok, fail } from "@/lib/api/response";
import { requireAuth, requirePermission } from "@/lib/rbac/guard";
import { normalizeUtcDate } from "@/modules/activity/activity-attendance.service";

const createSchema = z.object({
  date: z.string().min(8),
  title: z.string().min(2),
  description: z.string().optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  await connectDB();
  const holidays = await HolidayModel.find().sort({ date: 1 }).lean();
  return ok(holidays);
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, "academic_attendance", "U");
  if (!auth.ok) return auth.response;

  const body = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return fail("VALIDATION_ERROR", "Invalid holiday payload.", 400);

  await connectDB();
  const normDate = normalizeUtcDate(parsed.data.date);
  const dup = await HolidayModel.findOne({ date: normDate }).lean();
  if (dup) return fail("CONFLICT", "A holiday is already set on this date.", 409);

  const created = await HolidayModel.create({
    date: normDate,
    title: parsed.data.title.trim(),
    description: parsed.data.description?.trim() || undefined,
    createdBy: auth.user.id,
  });

  const dateLabel = normDate.toLocaleDateString("en-GB");
  const noticeBody = created.description
    ? `${created.description} (Date: ${dateLabel})`
    : `Institution holiday declared on ${dateLabel}.`;

  const notice = await NoticeModel.create({
    title: `Holiday: ${created.title} (${dateLabel})`,
    body: noticeBody,
    category: "Holiday",
    audience: "everyone",
    status: "Active",
    createdBy: auth.user.id,
    approvedBy: auth.user.id,
  });

  const activeUsers = await UserModel.find({ status: "active" }).select("_id").lean();
  if (activeUsers.length > 0) {
    await NotificationModel.insertMany(
      activeUsers.map((u) => ({
        userId: u._id,
        type: "notice",
        title: `Holiday Notice: ${created.title}`,
        message: noticeBody,
        meta: {
          holidayId: created._id.toString(),
          noticeId: notice._id.toString(),
          date: normDate.toISOString(),
        },
      }))
    );
  }

  return ok(created, 201);
}

export async function DELETE(req: NextRequest) {
  const auth = await requirePermission(req, "academic_attendance", "U");
  if (!auth.ok) return auth.response;

  const id = new URL(req.url).searchParams.get("id");
  if (!id) return fail("VALIDATION_ERROR", "id is required.", 400);

  await connectDB();
  const deleted = await HolidayModel.findByIdAndDelete(id).lean();
  if (!deleted) return fail("NOT_FOUND", "Holiday not found.", 404);
  return ok({ deleted: true });
}
