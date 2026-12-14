import mongoose, { Schema, type Document, type Model } from "mongoose";
import { auditFieldsPlugin } from "@/db/plugins/audit-fields.plugin";
import type { UserRole } from "@/types/auth";

export interface IRole extends Document {
  key: UserRole;
  label: string;
  description: string;
  permissions: Record<string, string[]>;
  isSystem: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const RoleSchema = new Schema<IRole>(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      enum: [
        "super_admin",
        "admin",
        "teacher",
        "normal_student",
        "course_student",
        "parent",
        "management",
      ],
    },
    label: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    permissions: { type: Schema.Types.Mixed, default: {} },
    isSystem: { type: Boolean, default: true },
  },
  { timestamps: true }
);

RoleSchema.plugin(auditFieldsPlugin);

export const RoleModel: Model<IRole> =
  mongoose.models.Role || mongoose.model<IRole>("Role", RoleSchema);
