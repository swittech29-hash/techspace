import mongoose, { Schema, Document } from "mongoose";

export interface ICoinTransfer extends Document {
  senderId: string;
  recipientId?: string;
  recipientUsername?: string;
  amount: number;
  message: string;
  type: "direct" | "claim_link";
  claimLinkId?: string;
  status: "pending" | "completed" | "expired";
  expiresAt?: Date;
  createdAt: Date;
}

const CoinTransferSchema = new Schema<ICoinTransfer>({
  senderId: { type: String, required: true },
  recipientId: { type: String },
  recipientUsername: { type: String },
  amount: { type: Number, required: true, min: 1 },
  message: { type: String, default: "" },
  type: { type: String, enum: ["direct", "claim_link"], default: "direct" },
  claimLinkId: { type: String },
  status: { type: String, enum: ["pending", "completed", "expired"], default: "pending" },
  expiresAt: { type: Date }
}, { timestamps: true });

export const CoinTransfer = mongoose.model<ICoinTransfer>("CoinTransfer", CoinTransferSchema);