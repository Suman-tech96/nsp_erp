import { connectDB } from "@/db/connection";
import { FeeModel } from "@/db/models/system/fee.model";
import { InstitutionSettingModel } from "@/db/models/system/institution-setting.model";
import { notifyStudentAndParentsInApp } from "@/lib/notifications/in-app";
import { recordAudit } from "@/modules/shared/audit.service";

export async function listFees(studentId?: string) {
  await connectDB();
  const filter = studentId ? { studentId } : {};
  return FeeModel.find(filter)
    .populate("studentId", "name studentIdCode email")
    .sort({ dueDate: 1 })
    .lean();
}

export async function createFee(
  input: {
    studentId: string;
    feeType: "admission" | "course" | "activity";
    title: string;
    amount: number;
    dueDate: string;
    instalments?: Array<{ label: string; amount: number; dueDate: string }>;
  },
  actor: { id: string; role: string; ip?: string }
) {
  await connectDB();
  const fee = await FeeModel.create({
    studentId: input.studentId,
    feeType: input.feeType,
    title: input.title.trim(),
    amount: input.amount,
    paidAmount: 0,
    dueDate: new Date(input.dueDate),
    status: "due",
    instalments: (input.instalments ?? []).map((inst) => ({
      label: inst.label,
      amount: inst.amount,
      dueDate: new Date(inst.dueDate),
      paid: false,
    })),
    createdBy: actor.id,
  });

  const settings = await InstitutionSettingModel.findOne()
    .select("upiId feeQrCodeUrl")
    .lean();

  const paymentParts: string[] = [];
  if (settings?.upiId) paymentParts.push(`UPI ID: ${settings.upiId}`);
  if (settings?.feeQrCodeUrl) paymentParts.push(`QR Code: ${settings.feeQrCodeUrl}`);
  const paymentNote =
    paymentParts.length > 0
      ? ` Pay via ${paymentParts.join(" | ")} and upload your payment confirmation screenshot in Fees.`
      : " Open Fees to view payment details and upload your confirmation screenshot.";

  await notifyStudentAndParentsInApp({
    studentId: input.studentId,
    type: "general",
    title: `Fee Generated: ${fee.title} (₹${fee.amount})`,
    message: `Due on ${new Date(fee.dueDate).toLocaleDateString("en-GB")}.${paymentNote}`,
    includeParents: true,
    meta: {
      feeId: fee._id.toString(),
      upiId: settings?.upiId || "",
      qrCodeUrl: settings?.feeQrCodeUrl || "",
      link: "/student/fees",
    },
  });

  await recordAudit({
    actorId: actor.id,
    actorRole: actor.role,
    action: "fee_create",
    area: "fees",
    targetId: fee._id.toString(),
    details: { amount: input.amount, feeType: input.feeType },
    ip: actor.ip,
  });

  return fee;
}
