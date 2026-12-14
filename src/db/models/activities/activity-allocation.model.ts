import mongoose, { Schema, type Document, type Model } from "mongoose";
import { auditFieldsPlugin } from "@/db/plugins/audit-fields.plugin";

export interface IActivityAllocation extends Document {
  studentId: mongoose.Types.ObjectId;
  activityId: mongoose.Types.ObjectId;
  startDate: Date;
  endDate?: Date;
  status: "active" | "ended";
  allocatedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ActivityAllocationSchema = new Schema<IActivityAllocation>(
  {
    studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    activityId: { type: Schema.Types.ObjectId, ref: "Activity", required: true, index: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date },
    status: { type: String, enum: ["active", "ended"], default: "active", index: true },
    allocatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

ActivityAllocationSchema.index({ studentId: 1, activityId: 1, status: 1 });

ActivityAllocationSchema.plugin(auditFieldsPlugin);

export const ActivityAllocationModel: Model<IActivityAllocation> =
  mongoose.models.ActivityAllocation ||
  mongoose.model<IActivityAllocation>("ActivityAllocation", ActivityAllocationSchema);
