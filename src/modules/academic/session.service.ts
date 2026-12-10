import { connectDB } from "@/db/connection";
import { AcademicSessionModel } from "@/db/models/academics/academic-session.model";
import { recordAudit } from "@/modules/shared/audit.service";
import { ServiceError } from "@/modules/shared/student.service";

export async function listSessions() {
  await connectDB();
  return AcademicSessionModel.find().sort({ startDate: -1 }).lean();
}

export async function createSession(
  input: { name: string; startDate: string; endDate: string },
  actor: { id: string; role: string; ip?: string }
) {
  await connectDB();
  const exists = await AcademicSessionModel.findOne({ name: input.name.trim() }).lean();
  if (exists) throw new ServiceError("CONFLICT", "Session already exists.", 409);

  const session = await AcademicSessionModel.create({
    name: input.name.trim(),
    startDate: new Date(input.startDate),
    endDate: new Date(input.endDate),
    status: "active",
  });

  await recordAudit({
    actorId: actor.id,
    actorRole: actor.role,
    action: "session_create",
    area: "academic_setup",
    targetId: session._id.toString(),
    ip: actor.ip,
  });

  return session;
}

export async function updateSession(
  id: string,
  updates: { name?: string; startDate?: string; endDate?: string; status?: "active" | "closed" },
  actor: { id: string; role: string; ip?: string }
) {
  await connectDB();
  const payload: Record<string, unknown> = {};
  if (updates.name) payload.name = updates.name.trim();
  if (updates.startDate) payload.startDate = new Date(updates.startDate);
  if (updates.endDate) payload.endDate = new Date(updates.endDate);
  if (updates.status) payload.status = updates.status;

  const updated = await AcademicSessionModel.findByIdAndUpdate(
    id,
    { $set: payload },
    { new: true }
  ).lean();
  if (!updated) throw new ServiceError("NOT_FOUND", "Session not found.", 404);

  await recordAudit({
    actorId: actor.id,
    actorRole: actor.role,
    action: "session_update",
    area: "academic_setup",
    targetId: id,
    ip: actor.ip,
  });

  return updated;
}
