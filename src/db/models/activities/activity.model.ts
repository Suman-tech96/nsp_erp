import mongoose, { Schema, type Document, type Model } from "mongoose";
import { auditFieldsPlugin } from "@/db/plugins/audit-fields.plugin";

export type ActivityCategory =
  | "Yoga"
  | "Drama"
  | "Dance"
  | "Music"
  | "Art"
  | "Sports"
  | "Other";

export interface IActivity extends Document {
  name: string;
  category: ActivityCategory;
  description?: string;
  capacity: number;
  instructorId?: mongoose.Types.ObjectId; // Ref StaffProfile
  status: "active" | "archived";
  createdAt: Date;
  updatedAt: Date;
}

const ActivitySchema = new Schema<IActivity>(
  {
    name: { type: String, required: true, trim: true, index: true },
    category: {
      type: String,
      required: true,
      enum: ["Yoga", "Drama", "Dance", "Music", "Art", "Sports", "Other"],
      index: true,
    },
    description: { type: String, trim: true },
    capacity: { type: Number, required: true, min: 1 },
    instructorId: { type: Schema.Types.ObjectId, ref: "StaffProfile", index: true },
    status: { type: String, enum: ["active", "archived"], default: "active", index: true },
  },
  { timestamps: true }
);

ActivitySchema.plugin(auditFieldsPlugin);

export const ActivityModel: Model<IActivity> =
  mongoose.models.Activity || mongoose.model<IActivity>("Activity", ActivitySchema);
