import mongoose, { Schema, type Document, type Model } from "mongoose";
import { auditFieldsPlugin } from "@/db/plugins/audit-fields.plugin";

export interface IParent extends Document {
  userId: mongoose.Types.ObjectId;
  name: string;
  email: string;
  mobile?: string;
  address?: string;
  occupation?: string;
  createdAt: Date;
  updatedAt: Date;
}

const ParentSchema = new Schema<IParent>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true, unique: true },
    mobile: { type: String, trim: true },
    address: { type: String, trim: true },
    occupation: { type: String, trim: true },
  },
  { timestamps: true }
);

ParentSchema.plugin(auditFieldsPlugin);

export const ParentModel: Model<IParent> =
  mongoose.models.Parent || mongoose.model<IParent>("Parent", ParentSchema);
