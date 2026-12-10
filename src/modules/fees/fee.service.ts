import { connectDB } from "@/db/connection";
import { FeeModel } from "@/db/models/system/fee.model";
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
