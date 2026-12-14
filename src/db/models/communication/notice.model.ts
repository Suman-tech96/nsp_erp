import mongoose, { Schema, type Document, type Model } from "mongoose";
import { auditFieldsPlugin } from "@/db/plugins/audit-fields.plugin";

export type NoticeCategory =
  | "General"
  | "Activity"
  | "Class test"
  | "Exam"
  | "Holiday"
  | "Meeting"
  | "Academic"
  | "Administrative";

export type NoticeAudience =
  | "everyone"
  | "normal_students"
  | "course_students"
  | "parents"
  | "teachers"
  | "staff";

export type NoticeStatus =
  | "Draft"
  | "Pending approval"
  | "Scheduled"
  | "Active"
  | "Archived";

export interface INotice extends Document {
  title: string;
  body: string;
  category: NoticeCategory;
  audience: NoticeAudience;
  status: NoticeStatus;
  publishAt?: Date;
  createdBy: mongoose.Types.ObjectId;
  approvedBy?: mongoose.Types.ObjectId;
  readBy: Array<{ userId: mongoose.Types.ObjectId; readAt: Date }>;
  createdAt: Date;
  updatedAt: Date;
}

const NoticeSchema = new Schema<INotice>(
  {
    title: { type: String, required: true, trim: true },
    body: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ["General", "Activity", "Class test", "Exam", "Holiday", "Meeting", "Academic", "Administrative"],
      default: "General",
    },
    audience: {
      type: String,
      enum: ["everyone", "normal_students", "course_students", "parents", "teachers", "staff"],
      default: "everyone",
      index: true,
    },
    status: {
      type: String,
      enum: ["Draft", "Pending approval", "Scheduled", "Active", "Archived"],
      default: "Draft",
      index: true,
    },
    publishAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    approvedBy: { type: Schema.Types.ObjectId, ref: "User" },
    readBy: [
      {
        userId: { type: Schema.Types.ObjectId, ref: "User" },
        readAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

NoticeSchema.index({ status: 1, audience: 1, createdAt: -1 });

NoticeSchema.plugin(auditFieldsPlugin);

export const NoticeModel: Model<INotice> =
  mongoose.models.Notice || mongoose.model<INotice>("Notice", NoticeSchema);
