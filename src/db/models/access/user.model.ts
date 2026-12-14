import mongoose, { Schema, type Document, type Model } from "mongoose";
import { auditFieldsPlugin } from "@/db/plugins/audit-fields.plugin";
import type { AccountStatus, StudentType, UserRole } from "@/types/auth";

export interface IUser extends Document {
  name: string;
  role: UserRole;
  studentTypes: StudentType[];
  mobile?: string;
  email?: string;
  studentIdCode?: string; // FR-003: Student ID for children without a mobile
  passwordHash?: string;
  status: AccountStatus;
  sessionVersion: number; // FR-004: Incremented to end active sessions
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    role: {
      type: String,
      required: true,
      enum: [
        "super_admin",
        "admin",
        "teacher",
        "normal_student",
        "course_student",
        "parent",
        "management",
      ],
      index: true,
    },
    studentTypes: {
      type: [String],
      enum: ["normal", "course"],
      default: [],
    },
    mobile: { type: String, trim: true, sparse: true, index: true },
    email: { type: String, trim: true, lowercase: true, sparse: true, index: true },
    studentIdCode: { type: String, trim: true, lowercase: true, unique: true, sparse: true },
    passwordHash: { type: String, select: false },
    status: {
      type: String,
      enum: ["active", "inactive", "deactivated"],
      default: "active",
      index: true,
    },
    sessionVersion: { type: Number, default: 1 },
    lastLoginAt: { type: Date },
  },
  { timestamps: true }
);

UserSchema.plugin(auditFieldsPlugin);

export const UserModel: Model<IUser> =
  mongoose.models.User || mongoose.model<IUser>("User", UserSchema);
