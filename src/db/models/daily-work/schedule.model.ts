import mongoose, { Schema, type Document, type Model } from "mongoose";
import { auditFieldsPlugin } from "@/db/plugins/audit-fields.plugin";

export type DayOfWeek = "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat" | "Sun";

export interface ISchedule extends Document {
  targetType: "activity" | "academic";
  activityId?: mongoose.Types.ObjectId;
  batchId?: mongoose.Types.ObjectId;
  classId?: mongoose.Types.ObjectId;
  subjectId?: mongoose.Types.ObjectId;
  staffId?: mongoose.Types.ObjectId;
  daysOfWeek: DayOfWeek[];
  startTime: string; // "HH:MM" 24h format
  endTime: string; // "HH:MM" 24h format
  place: string;
  status: "scheduled" | "changed" | "cancelled";
  changeNote?: string;
  createdAt: Date;
  updatedAt: Date;
}

const ScheduleSchema = new Schema<ISchedule>(
  {
    targetType: { type: String, enum: ["activity", "academic"], required: true, index: true },
    activityId: { type: Schema.Types.ObjectId, ref: "Activity", index: true },
    batchId: { type: Schema.Types.ObjectId, ref: "Batch" },
    classId: { type: Schema.Types.ObjectId, ref: "ClassSection" },
    subjectId: { type: Schema.Types.ObjectId, ref: "Subject" },
    staffId: { type: Schema.Types.ObjectId, ref: "StaffProfile", index: true },
    daysOfWeek: {
      type: [String],
      enum: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
      required: true,
    },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    place: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ["scheduled", "changed", "cancelled"],
      default: "scheduled",
      index: true,
    },
    changeNote: { type: String, trim: true },
  },
  { timestamps: true }
);

ScheduleSchema.plugin(auditFieldsPlugin);

export const ScheduleModel: Model<ISchedule> =
  mongoose.models.Schedule || mongoose.model<ISchedule>("Schedule", ScheduleSchema);
