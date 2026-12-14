import mongoose, { Schema, type Document, type Model } from "mongoose";
import { auditFieldsPlugin } from "@/db/plugins/audit-fields.plugin";

export interface ILeaveRequest extends Document {
  studentId: mongoose.Types.ObjectId;
  parentId?: mongoose.Types.ObjectId;
  requestedBy: mongoose.Types.ObjectId;
  fromDate: Date;
  toDate: Date;
  reason: string;
  status: "pending" | "approved" | "rejected";
  reviewedBy?: mongoose.Types.ObjectId;
  reviewedAt?: Date;
  reviewNote?: string;
  createdAt: Date;
  updatedAt: Date;
}

const LeaveRequestSchema = new Schema<ILeaveRequest>(
  {
    studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    parentId: { type: Schema.Types.ObjectId, ref: "Parent" },
    requestedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    fromDate: { type: Date, required: true },
    toDate: { type: Date, required: true },
    reason: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      index: true,
    },
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User" },
    reviewedAt: { type: Date },
    reviewNote: { type: String, trim: true },
  },
  { timestamps: true }
);

LeaveRequestSchema.plugin(auditFieldsPlugin);

export const LeaveRequestModel: Model<ILeaveRequest> =
  mongoose.models.LeaveRequest ||
  mongoose.model<ILeaveRequest>("LeaveRequest", LeaveRequestSchema);
