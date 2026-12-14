import mongoose, { Schema, type Document, type Model } from "mongoose";
import { auditFieldsPlugin } from "@/db/plugins/audit-fields.plugin";

export interface IStaffProfile extends Document {
  userId: mongoose.Types.ObjectId;
  employeeCode: string;
  name: string;
  email: string;
  mobile?: string;
  specialisations: string[];
  qualification?: string;
  joiningDate?: Date;
  status: "active" | "inactive";
  createdAt: Date;
  updatedAt: Date;
}

const StaffProfileSchema = new Schema<IStaffProfile>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    employeeCode: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true, unique: true },
    mobile: { type: String, trim: true },
    specialisations: { type: [String], default: [] },
    qualification: { type: String, trim: true },
    joiningDate: { type: Date },
    status: { type: String, enum: ["active", "inactive"], default: "active", index: true },
  },
  { timestamps: true }
);

StaffProfileSchema.plugin(auditFieldsPlugin);

export const StaffProfileModel: Model<IStaffProfile> =
  mongoose.models.StaffProfile ||
  mongoose.model<IStaffProfile>("StaffProfile", StaffProfileSchema);
