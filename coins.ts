import { Router } from "express";
import { User } from "../models/User.js";
import { Transaction } from "../models/Transaction.js";
import { CoinTransfer } from "../models/CoinTransfer.js";
import { ClaimLink } from "../models/ClaimLink.js";
import { auth } from "../middleware/auth.js";

const router = Router();

// ===== DIRECT TRANSFER =====
router.post("/transfer", auth, async (req, res) => {
  try {
    const { recipient, amount, message } = req.body;
    const sender = req.user;

    if (!sender) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    if (sender.txCoins < amount) {
      return res.status(400).json({ success: false, message: "Insufficient coins" });
    }

    if (!recipient || recipient.trim() === "") {
      return res.status(400).json({ success: false, message: "Recipient username required" });
    }

    if (recipient === sender.username) {
      return res.status(400).json({ success: false, message: "Cannot transfer to yourself" });
    }

    const recipientUser = await User.findOne({ username: recipient });
    if (!recipientUser) {
      return res.status(404).json({ success: false, message: "Recipient not found" });
    }

    // Deduct from sender
    sender.txCoins -= amount;
    await sender.save();

    // Add to recipient
    recipientUser.txCoins += amount;
    await recipientUser.save();

    // Create transaction records
    await Transaction.create({
      userId: sender._id,
      type: "transfer_sent",
      txAmount: -amount,
      tzsAmount: 0,
      description: `Sent ${amount} SQ to @${recipient}`,
      status: "success"
    });

    await Transaction.create({
      userId: recipientUser._id,
      type: "transfer_received",
      txAmount: amount,
      tzsAmount: 0,
      description: `Received ${amount} SQ from @${sender.username}`,
      status: "success"
    });

    await CoinTransfer.create({
      senderId: sender._id,
      recipientId: recipientUser._id,
      recipientUsername: recipient,
      amount,
      message: message || `Coins transfer from @${sender.username}`,
      type: "direct",
      status: "completed"
    });

    res.json({
      success: true,
      message: `Successfully transferred ${amount} SQ to @${recipient}`,
      newBalance: sender.txCoins
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ===== CREATE CLAIM LINK =====
router.post("/create-claim-link", auth, async (req, res) => {
  try {
    const { amount, totalRecipients, claimLimit, message } = req.body;
    const sender = req.user;

    if (!sender) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    if (sender.txCoins < amount) {
      return res.status(400).json({ success: false, message: "Insufficient coins" });
    }

    if (totalRecipients < 1 || totalRecipients > 100) {
      return res.status(400).json({ success: false, message: "Recipients must be between 1 and 100" });
    }

    if (claimLimit < 1 || claimLimit > amount) {
      return res.status(400).json({ success: false, message: "Claim limit cannot exceed total amount" });
    }

    // Deduct from sender
    sender.txCoins -= amount;
    await sender.save();

    // Generate unique link ID
    const linkId = Math.random().toString(36).substring(2, 15) + 
                   Math.random().toString(36).substring(2, 15);

    // Create claim link
    const claimLink = await ClaimLink.create({
      linkId,
      senderId: sender._id,
      senderUsername: sender.username || sender.email,
      totalAmount: amount,
      remainingAmount: amount,
      totalRecipients,
      claimedCount: 0,
      claimLimit,
      message: message || `${sender.username || sender.email} is sharing ${amount} SQ!`,
      isActive: true,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days
    });

    // Create transaction
    await Transaction.create({
      userId: sender._id,
      type: "claim_link_created",
      txAmount: -amount,
      tzsAmount: 0,
      description: `Created claim link for ${amount} SQ (${totalRecipients} recipients)`,
      status: "success"
    });

    const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";

    res.json({
      success: true,
      claimId: linkId,
      link: `${frontendUrl}/claim/${linkId}`
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ===== CLAIM COINS FROM LINK =====
router.post("/claim/:linkId", auth, async (req, res) => {
  try {
    const { linkId } = req.params;
    const user = req.user;

    if (!user) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    const claimLink = await ClaimLink.findOne({ linkId, isActive: true });
    if (!claimLink) {
      return res.status(404).json({ success: false, message: "Invalid or expired claim link" });
    }

    if (claimLink.expiresAt < new Date()) {
      claimLink.isActive = false;
      await claimLink.save();
      return res.status(400).json({ success: false, message: "Link has expired" });
    }

    if (claimLink.claimedCount >= claimLink.totalRecipients) {
      return res.status(400).json({ success: false, message: "All coins have been claimed" });
    }

    // Check if user already claimed
    const alreadyClaimed = claimLink.claims.some(
      (c: any) => c.userId === user._id.toString()
    );
    if (alreadyClaimed) {
      return res.status(400).json({ success: false, message: "You have already claimed from this link" });
    }

    // Check remaining amount
    const claimAmount = Math.min(claimLink.claimLimit, claimLink.remainingAmount);
    if (claimAmount < 1) {
      return res.status(400).json({ success: false, message: "No coins remaining" });
    }

    // Add to user
    user.txCoins += claimAmount;
    await user.save();

    // Update claim link
    claimLink.remainingAmount -= claimAmount;
    claimLink.claimedCount += 1;
    claimLink.claims.push({
      userId: user._id,
      username: user.username || user.email,
      amount: claimAmount,
      claimedAt: new Date()
    });

    if (claimLink.claimedCount >= claimLink.totalRecipients || 
        claimLink.remainingAmount < claimLink.claimLimit) {
      claimLink.isActive = false;
    }
    await claimLink.save();

    // Create transaction
    await Transaction.create({
      userId: user._id,
      type: "claim_link_received",
      txAmount: claimAmount,
      tzsAmount: 0,
      description: `Claimed ${claimAmount} SQ from ${claimLink.senderUsername}'s link`,
      status: "success"
    });

    res.json({
      success: true,
      amount: claimAmount,
      message: `Congratulations! You received ${claimAmount} SQ from @${claimLink.senderUsername}`
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ===== GET CLAIM LINK INFO =====
router.get("/claim/:linkId", async (req, res) => {
  try {
    const { linkId } = req.params;
    const claimLink = await ClaimLink.findOne({ linkId });
    
    if (!claimLink) {
      return res.status(404).json({ success: false, message: "Link not found" });
    }

    res.json({
      success: true,
      link: {
        senderUsername: claimLink.senderUsername,
        totalAmount: claimLink.totalAmount,
        remainingAmount: claimLink.remainingAmount,
        totalRecipients: claimLink.totalRecipients,
        claimedCount: claimLink.claimedCount,
        message: claimLink.message,
        isActive: claimLink.isActive,
        expiresAt: claimLink.expiresAt
      }
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ===== GET USER'S TRANSFER HISTORY =====
router.get("/history", auth, async (req, res) => {
  try {
    const user = req.user;
    if (!user) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    const transfers = await CoinTransfer.find({
      $or: [
        { senderId: user._id },
        { recipientId: user._id }
      ]
    }).sort({ createdAt: -1 }).limit(50);

    res.json({ success: true, transfers });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

export default router;