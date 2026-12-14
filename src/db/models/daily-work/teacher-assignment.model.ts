import mongoose, { Schema, type Document, type Model } from "mongoose";
import { auditFieldsPlugin } from "@/db/plugins/audit-fields.plugin";

export interface ITeacherAssignment extends Document {
  staffId: mongoose.Types.ObjectId;
  targetType: "activity" | "academic";
  activityId?: mongoose.Types.ObjectId;
  courseId?: mongoose.Types.ObjectId;
  batchId?: mongoose.Types.ObjectId;
  classId?: mongoose.Types.ObjectId;
  subjectId?: mongoose.Types.ObjectId;
  startDate: Date;
  endDate?: Date;
  status: "active" | "ended";
  assignedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const TeacherAssignmentSchema = new Schema<ITeacherAssignment>(
  {
    staffId: { type: Schema.Types.ObjectId, ref: "StaffProfile", required: true, index: true },
    targetType: { type: String, enum: ["activity", "academic"], required: true, index: true },
    activityId: { type: Schema.Types.ObjectId, ref: "Activity", index: true },
    courseId: { type: Schema.Types.ObjectId, ref: "Course" },
    batchId: { type: Schema.Types.ObjectId, ref: "Batch" },
    classId: { type: Schema.Types.ObjectId, ref: "ClassSection" },
    subjectId: { type: Schema.Types.ObjectId, ref: "Subject" },
    startDate: { type: Date, required: true },
    endDate: { type: Date },
    status: { type: String, enum: ["active", "ended"], default: "active", index: true },
    assignedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

TeacherAssignmentSchema.plugin(auditFieldsPlugin);

export const TeacherAssignmentModel: Model<ITeacherAssignment> =
  mongoose.models.TeacherAssignment ||
  mongoose.model<ITeacherAssignment>("TeacherAssignment", TeacherAssignmentSchema);
