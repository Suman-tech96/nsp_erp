import { NextRequest } from "next/server";
import { z } from "zod";
import { connectDB } from "@/db/connection";
import { FeeModel } from "@/db/models/system/fee.model";
import { StudentModel } from "@/db/models/people/student.model";
import { ok, fail } from "@/lib/api/response";
import { requirePermission } from "@/lib/rbac/guard";
import { createFee, listFees } from "@/modules/fees/fee.service";

const createSchema = z.object({
  studentId: z.string().min(1),
  feeType: z.enum(["admission", "course", "activity"]),
  title: z.string().min(2),
  amount: z.number().min(1),
  dueDate: z.string().min(8),
});

export async function GET(req: NextRequest) {
  const auth = await requirePermission(req, "fees", "R");
  if (!auth.ok) return auth.response;

  let studentId = new URL(req.url).searchParams.get("studentId") ?? undefined;
  if (auth.user.role === "normal_student" || auth.user.role === "course_student") {
    await connectDB();
    const stu = await StudentModel.findOne({ userId: auth.user.id }).select("_id").lean();
    if (!stu) return ok([]);
    studentId = stu._id.toString();
  }
  return ok(await listFees(studentId));
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, "fees", "C");
  if (!auth.ok) return auth.response;

  const body = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return fail("VALIDATION_ERROR", "Invalid fee payload.", 400, parsed.error.flatten());
  const fee = await createFee(parsed.data, {
    id: auth.user.id,
    role: auth.user.role,
    ip: req.headers.get("x-forwarded-for") ?? undefined,
  });
  return ok(fee, 201);
}

export async function DELETE(req: NextRequest) {
  const auth = await requirePermission(req, "fees", "U");
  if (!auth.ok) return auth.response;
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return fail("VALIDATION_ERROR", "id is required.", 400);
  await connectDB();
  await FeeModel.findByIdAndDelete(id);
  return ok({ deleted: true });
}
