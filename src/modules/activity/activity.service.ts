import { connectDB } from "@/db/connection";
import { ActivityModel, type ActivityCategory } from "@/db/models/activities/activity.model";
import { ActivityAllocationModel } from "@/db/models/activities/activity-allocation.model";
import { recordAudit } from "@/modules/shared/audit.service";
import { ServiceError } from "@/modules/shared/student.service";

export async function listActivities(params?: { category?: string; status?: string }) {
  await connectDB();
  const filter: Record<string, unknown> = {};
  if (params?.category) filter.category = params.category;
  if (params?.status) filter.status = params.status;

  const activities = await ActivityModel.find(filter)
    .populate("instructorId", "name employeeCode email")
    .sort({ createdAt: -1 })
    .lean();

  const counts = await ActivityAllocationModel.aggregate([
    { $match: { status: "active" } },
    { $group: { _id: "$activityId", count: { $sum: 1 } } },
  ]);
  const countMap = new Map<string, number>(
    counts.map((c: { _id: unknown; count: number }) => [String(c._id), c.count])
  );

  return activities.map((a) => ({
    ...a,
    activeCount: countMap.get(String(a._id)) ?? 0,
  }));
}

export async function createActivity(
  input: {
    name: string;
    category: ActivityCategory;
    description?: string;
    capacity: number;
    instructorId?: string;
  },
  actor: { id: string; role: string; ip?: string }
) {
  await connectDB();
  const activity = await ActivityModel.create({
    name: input.name.trim(),
    category: input.category,
    description: input.description?.trim() || undefined,
    capacity: input.capacity,
    ...(input.instructorId ? { instructorId: input.instructorId } : {}),
  });

  await recordAudit({
    actorId: actor.id,
    actorRole: actor.role,
    action: "activity_create",
    area: "activities_setup",
    targetId: activity._id.toString(),
    details: { name: activity.name, category: activity.category, capacity: activity.capacity },
    ip: actor.ip,
  });

  return activity;
}

export async function updateActivity(
  id: string,
  updates: {
    name?: string;
    category?: ActivityCategory;
    description?: string;
    capacity?: number;
    instructorId?: string | null;
    status?: "active" | "archived";
  },
  actor: { id: string; role: string; ip?: string }
) {
  await connectDB();
  const activity = await ActivityModel.findById(id);
  if (!activity) throw new ServiceError("NOT_FOUND", "Activity not found.", 404);

  if (updates.name) activity.name = updates.name.trim();
  if (updates.category) activity.category = updates.category;
  if (updates.description !== undefined) activity.description = updates.description.trim() || undefined;
  if (updates.capacity !== undefined) activity.capacity = updates.capacity;
  if (updates.instructorId !== undefined) {
    activity.instructorId = (updates.instructorId || undefined) as typeof activity.instructorId;
  }
  if (updates.status) activity.status = updates.status;

  await activity.save();

  await recordAudit({
    actorId: actor.id,
    actorRole: actor.role,
    action: "activity_update",
    area: "activities_setup",
    targetId: id,
    ip: actor.ip,
  });

  return activity;
}
