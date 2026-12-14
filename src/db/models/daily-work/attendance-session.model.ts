import mongoose, { Schema, type Document, type Model } from "mongoose";
import { auditFieldsPlugin } from "@/db/plugins/audit-fields.plugin";

export interface IAttendanceSession extends Document {
  mode: "activity" | "academic";
  date: Date; // Normalized UTC midnight YYYY-MM-DD
  activityId?: mongoose.Types.ObjectId;
  batchId?: mongoose.Types.ObjectId;
  classId?: mongoose.Types.ObjectId;
  subjectId?: mongoose.Types.ObjectId;
  submittedBy: mongoose.Types.ObjectId;
  submittedAt: Date;
  status: "submitted" | "locked";
  createdAt: Date;
  updatedAt: Date;
}

const AttendanceSessionSchema = new Schema<IAttendanceSession>(
  {
    mode: { type: String, enum: ["activity", "academic"], required: true, index: true },
    date: { type: Date, required: true, index: true },
    activityId: { type: Schema.Types.ObjectId, ref: "Activity", index: true },
    batchId: { type: Schema.Types.ObjectId, ref: "Batch", index: true },
    classId: { type: Schema.Types.ObjectId, ref: "ClassSection" },
    subjectId: { type: Schema.Types.ObjectId, ref: "Subject", index: true },
    submittedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    submittedAt: { type: Date, default: Date.now },
    status: { type: String, enum: ["submitted", "locked"], default: "submitted" },
  },
  { timestamps: true }
);

// Key check: one submission per session
AttendanceSessionSchema.index(
  { mode: 1, activityId: 1, date: 1 },
  { unique: true, partialFilterExpression: { mode: "activity" } }
);
AttendanceSessionSchema.index(
  { mode: 1, batchId: 1, subjectId: 1, date: 1 },
  { unique: true, partialFilterExpression: { mode: "academic" } }
);

AttendanceSessionSchema.plugin(auditFieldsPlugin);

export const AttendanceSessionModel: Model<IAttendanceSession> =
  mongoose.models.AttendanceSession ||
  mongoose.model<IAttendanceSession>("AttendanceSession", AttendanceSessionSchema);
