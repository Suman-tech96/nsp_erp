import mongoose, { Schema, type Document, type Model } from "mongoose";
import { auditFieldsPlugin } from "@/db/plugins/audit-fields.plugin";

export type AttendanceStatus = "Present" | "Absent" | "Late" | "Excused";

export interface IAttendanceChange {
  oldStatus: AttendanceStatus;
  newStatus: AttendanceStatus;
  reason: string;
  changedBy: mongoose.Types.ObjectId;
  changedAt: Date;
  approvedBy?: mongoose.Types.ObjectId;
  approvedAt?: Date;
}

export interface IAttendanceRecord extends Document {
  sessionId: mongoose.Types.ObjectId;
  studentId: mongoose.Types.ObjectId;
  mode: "activity" | "academic";
  date: Date;
  activityId?: mongoose.Types.ObjectId;
  batchId?: mongoose.Types.ObjectId;
  subjectId?: mongoose.Types.ObjectId;
  status: AttendanceStatus;
  remark?: string;
  changeHistory: IAttendanceChange[];
  pendingEdit?: {
    requestedStatus: AttendanceStatus;
    requestedRemark?: string;
    reason: string;
    requestedBy: mongoose.Types.ObjectId;
    requestedAt: Date;
  };
  createdAt: Date;
  updatedAt: Date;
}

const AttendanceRecordSchema = new Schema<IAttendanceRecord>(
  {
    sessionId: { type: Schema.Types.ObjectId, ref: "AttendanceSession", required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    mode: { type: String, enum: ["activity", "academic"], required: true, index: true },
    date: { type: Date, required: true, index: true },
    activityId: { type: Schema.Types.ObjectId, ref: "Activity" },
    batchId: { type: Schema.Types.ObjectId, ref: "Batch" },
    subjectId: { type: Schema.Types.ObjectId, ref: "Subject" },
    status: {
      type: String,
      enum: ["Present", "Absent", "Late", "Excused"],
      required: true,
    },
    remark: { type: String, trim: true },
    changeHistory: [
      {
        oldStatus: { type: String, enum: ["Present", "Absent", "Late", "Excused"] },
        newStatus: { type: String, enum: ["Present", "Absent", "Late", "Excused"] },
        reason: { type: String },
        changedBy: { type: Schema.Types.ObjectId, ref: "User" },
        changedAt: { type: Date, default: Date.now },
        approvedBy: { type: Schema.Types.ObjectId, ref: "User" },
        approvedAt: { type: Date },
      },
    ],
    pendingEdit: {
      requestedStatus: { type: String, enum: ["Present", "Absent", "Late", "Excused"] },
      requestedRemark: { type: String },
      reason: { type: String },
      requestedBy: { type: Schema.Types.ObjectId, ref: "User" },
      requestedAt: { type: Date },
    },
  },
  { timestamps: true }
);

AttendanceRecordSchema.index({ sessionId: 1, studentId: 1 }, { unique: true });

AttendanceRecordSchema.plugin(auditFieldsPlugin);

export const AttendanceRecordModel: Model<IAttendanceRecord> =
  mongoose.models.AttendanceRecord ||
  mongoose.model<IAttendanceRecord>("AttendanceRecord", AttendanceRecordSchema);
