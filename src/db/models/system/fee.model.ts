import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IFee extends Document {
  studentId: mongoose.Types.ObjectId;
  feeType: "admission" | "course" | "activity";
  title: string;
  amount: number;
  paidAmount: number;
  dueDate: Date;
  status: "due" | "partial" | "paid" | "refunded";
  instalments: Array<{
    label: string;
    amount: number;
    dueDate: Date;
    paid: boolean;
  }>;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const FeeSchema = new Schema<IFee>(
  {
    studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    feeType: { type: String, enum: ["admission", "course", "activity"], required: true },
    title: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0 },
    paidAmount: { type: Number, default: 0, min: 0 },
    dueDate: { type: Date, required: true },
    status: {
      type: String,
      enum: ["due", "partial", "paid", "refunded"],
      default: "due",
      index: true,
    },
    instalments: [
      {
        label: { type: String, required: true },
        amount: { type: Number, required: true },
        dueDate: { type: Date, required: true },
        paid: { type: Boolean, default: false },
      },
    ],
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

export const FeeModel: Model<IFee> =
  mongoose.models.Fee || mongoose.model<IFee>("Fee", FeeSchema);
