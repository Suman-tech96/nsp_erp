import { connectDB } from "@/db/connection";
import { NotificationModel, type INotification } from "@/db/models/communication/notification.model";
import { ParentStudentLinkModel } from "@/db/models/people/parent-student-link.model";
import { StudentModel } from "@/db/models/people/student.model";
import { UserModel } from "@/db/models/access/user.model";

export async function notifyUserInApp(input: {
  userId?: string | null;
  type: INotification["type"];
  title: string;
  message: string;
  meta?: Record<string, unknown>;
}): Promise<void> {
  if (!input.userId) return;
  await connectDB();
  await NotificationModel.create({
    userId: input.userId,
    type: input.type,
    title: input.title,
    message: input.message,
    meta: input.meta,
  });
}

export async function notifyStudentAndParentsInApp(input: {
  studentId: string;
  type: INotification["type"];
  title: string;
  message: string;
  includeParents?: boolean;
  meta?: Record<string, unknown>;
}): Promise<void> {
  await connectDB();
  const student = await StudentModel.findById(input.studentId).select("userId").lean();
  const userIds = new Set<string>();

  if (student?.userId) {
    userIds.add(student.userId.toString());
  }

  if (input.includeParents) {
    const links = await ParentStudentLinkModel.find({
      studentId: input.studentId,
      status: "verified",
    })
      .populate("parentId", "userId")
      .lean();

    for (const link of links) {
      const parent = link.parentId as unknown as { userId?: { toString(): string } };
      if (parent?.userId) {
        userIds.add(parent.userId.toString());
      }
    }
  }

  if (userIds.size === 0) return;

  await NotificationModel.insertMany(
    Array.from(userIds).map((userId) => ({
      userId,
      type: input.type,
      title: input.title,
      message: input.message,
      meta: input.meta,
    }))
  );
}

export async function notifyAdminsInApp(input: {
  type: INotification["type"];
  title: string;
  message: string;
  meta?: Record<string, unknown>;
}): Promise<void> {
  await connectDB();
  const admins = await UserModel.find({
    role: { $in: ["admin", "super_admin"] },
    status: "active",
  })
    .select("_id")
    .lean();

  if (admins.length === 0) return;

  await NotificationModel.insertMany(
    admins.map((a) => ({
      userId: a._id,
      type: input.type,
      title: input.title,
      message: input.message,
      meta: input.meta,
    }))
  );
}

export async function notifySuperAdminsInApp(input: {
  type: INotification["type"];
  title: string;
  message: string;
  meta?: Record<string, unknown>;
}): Promise<void> {
  await connectDB();
  const superAdmins = await UserModel.find({
    role: "super_admin",
    status: "active",
  })
    .select("_id")
    .lean();

  if (superAdmins.length === 0) return;

  await NotificationModel.insertMany(
    superAdmins.map((a) => ({
      userId: a._id,
      type: input.type,
      title: input.title,
      message: input.message,
      meta: input.meta,
    }))
  );
}

export async function notifyUsersByRoleInApp(
  roles: string[],
  input: {
    type: INotification["type"];
    title: string;
    message: string;
    meta?: Record<string, unknown>;
  }
): Promise<void> {
  await connectDB();
  const users = await UserModel.find({
    role: { $in: roles },
    status: "active",
  })
    .select("_id")
    .lean();

  if (users.length === 0) return;

  await NotificationModel.insertMany(
    users.map((u) => ({
      userId: u._id,
      type: input.type,
      title: input.title,
      message: input.message,
      meta: input.meta,
    }))
  );
}
