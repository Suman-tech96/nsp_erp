import mongoose, { Schema, type Document, type Model } from "mongoose";
import { auditFieldsPlugin } from "@/db/plugins/audit-fields.plugin";

export interface IParentQuery extends Document {
  parentId?: mongoose.Types.ObjectId;
  studentId: mongoose.Types.ObjectId;
  recipientRole: "teacher" | "admin";
  subject: string;
  message: string;
  reply?: string;
  repliedBy?: mongoose.Types.ObjectId;
  repliedAt?: Date;
  status: "open" | "answered" | "closed";
  createdAt: Date;
  updatedAt: Date;
}

const ParentQuerySchema = new Schema<IParentQuery>(
  {
    parentId: { type: Schema.Types.ObjectId, ref: "Parent", index: true },
    studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    recipientRole: { type: String, enum: ["teacher", "admin"], default: "teacher" },
    subject: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    reply: { type: String, trim: true },
    repliedBy: { type: Schema.Types.ObjectId, ref: "User" },
    repliedAt: { type: Date },
    status: { type: String, enum: ["open", "answered", "closed"], default: "open", index: true },
  },
  { timestamps: true }
);

ParentQuerySchema.plugin(auditFieldsPlugin);

export const ParentQueryModel: Model<IParentQuery> =
  mongoose.models.ParentQuery ||
  mongoose.model<IParentQuery>("ParentQuery", ParentQuerySchema);
