import mongoose from "mongoose";

const TransactionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  type: { type: String, enum: ["topup", "deploy", "panel", "renew", "refund", "admin_grant"], required: true },
  txAmount: { type: Number, required: true },
  tzsAmount: { type: Number, default: 0 },
  speedpesaRef: { type: String, default: "" },
  channelProvider: { type: String, default: "" },
  status: { type: String, enum: ["pending", "success", "failed"], default: "pending" },
  createdAt: { type: Date, default: Date.now }
});

export const Transaction = mongoose.model("Transaction", TransactionSchema);

export interface ITransaction {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  type: "topup" | "deploy" | "panel" | "renew" | "refund" | "admin_grant";
  txAmount: number;
  tzsAmount: number;
  speedpesaRef: string;
  channelProvider: string;
  status: "pending" | "success" | "failed";
  createdAt: Date;
}
