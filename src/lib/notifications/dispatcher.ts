import { connectDB } from "@/db/connection";
import { StudentModel } from "@/db/models/people/student.model";
import { ParentStudentLinkModel } from "@/db/models/people/parent-student-link.model";
import { NotificationModel } from "@/db/models/communication/notification.model";
import { sendSmsWithRetry } from "@/lib/notifications/sms-dlt";
import type { AttendanceStatus } from "@/db/models/daily-work/attendance-record.model";

export interface AbsentAlertTarget {
  studentId: string;
  status: AttendanceStatus;
  date: Date;
  label: string; // Activity or Subject name
}

/**
 * Workflow 11: Alert linked parents on Absent; skip Excused/Present/Late;
 * retry SMS 3 times and create in-app alerts.
 */
export async function dispatchAbsenceAlerts(targets: AbsentAlertTarget[]): Promise<void> {
  const absentOnly = targets.filter((t) => t.status === "Absent");
  if (absentOnly.length === 0) return;

  await connectDB();

  for (const item of absentOnly) {
    const student = await StudentModel.findById(item.studentId)
      .select("name email mobile parentEmail parentMobile userId")
      .lean();
    if (!student) continue;

    const dateStr = item.date.toLocaleDateString("en-GB");
    const title = `Absence Alert: ${student.name}`;
    const message = `${student.name} was marked Absent for ${item.label} on ${dateStr}.`;

    const links = await ParentStudentLinkModel.find({
      studentId: student._id,
      status: "verified",
    })
      .populate("parentId", "userId email mobile")
      .lean();

    const notifiedMobiles = new Set<string>();

    for (const link of links) {
      const parent = link.parentId as unknown as {
        userId?: string;
        mobile?: string;
      };
      if (parent?.userId) {
        await NotificationModel.create({
          userId: parent.userId,
          type: "absence_alert",
          title,
          message,
          meta: { studentId: item.studentId, date: item.date },
        });
      }
      if (parent?.mobile && !notifiedMobiles.has(parent.mobile)) {
        notifiedMobiles.add(parent.mobile);
        void sendSmsWithRetry(parent.mobile, message, { studentId: item.studentId });
      }
    }

    if (student.parentMobile && !notifiedMobiles.has(student.parentMobile)) {
      void sendSmsWithRetry(student.parentMobile, message, { studentId: item.studentId });
    }
    if (student.userId) {
      await NotificationModel.create({
        userId: student.userId,
        type: "absence_alert",
        title,
        message,
        meta: { date: item.date },
      });
    }
  }
}
