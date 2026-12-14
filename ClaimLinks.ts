import mongoose, { Schema, Document } from "mongoose";

export interface IClaimLink extends Document {
  linkId: string;
  senderId: string;
  senderUsername: string;
  totalAmount: number;
  remainingAmount: number;
  totalRecipients: number;
  claimedCount: number;
  claimLimit: number;
  message: string;
  isActive: boolean;
  expiresAt: Date;
  claims: Array<{
    userId: string;
    username: string;
    amount: number;
    claimedAt: Date;
  }>;
  createdAt: Date;
}

const ClaimLinkSchema = new Schema<IClaimLink>({
  linkId: { type: String, required: true, unique: true },
  senderId: { type: String, required: true },
  senderUsername: { type: String, required: true },
  totalAmount: { type: Number, required: true },
  remainingAmount: { type: Number, required: true },
  totalRecipients: { type: Number, required: true },
  claimedCount: { type: Number, default: 0 },
  claimLimit: { type: Number, required: true },
  message: { type: String, default: "" },
  isActive: { type: Boolean, default: true },
  expiresAt: { type: Date, required: true },
  claims: [{
    userId: { type: String, required: true },
    username: { type: String, required: true },
    amount: { type: Number, required: true },
    claimedAt: { type: Date, default: Date.now }
  }]
}, { timestamps: true });

export const ClaimLink = mongoose.model<IClaimLink>("ClaimLink", ClaimLinkSchema);