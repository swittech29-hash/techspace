import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { Package } from "../models/Package.js";
import { Transaction } from "../models/Transaction.js";
import { User } from "../models/User.js";
import { authGuard, type AuthRequest } from "../middleware/auth.js";
import { banCheck } from "../middleware/banCheck.js";
import { paymentRateLimit } from "../middleware/rateLimit.js";
import { peterpay } from "../services/peterpay.js";
import { notifyOwner } from "../services/notify.js";
import multer from "multer";
import path from "path";
import fs from "fs";

const router = Router();
const MAX_DAILY_FAILURES = 7;
const SQ_RATE = 50; // 1 SQ = 50 TZS

// ============================================================
// MULTER SETUP (for MiniPay screenshots)
// ============================================================
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(process.cwd(), "uploads", "screenshots");
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const unique = `${Date.now()}_${Math.round(Math.random() * 1e9)}`;
    cb(null, `minipay_${unique}${path.extname(file.originalname)}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = /jpeg|jpg|png|gif|webp/;
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.test(ext)) {
      cb(null, true);
    } else {
      cb(new Error("Only images are allowed"));
    }
  }
});

// ============================================================
// HELPERS
// ============================================================
function getParam(val: string | string[]): string {
  return Array.isArray(val) ? (val[0] ?? "") : val;
}

function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

async function recordPaymentFailure(userId: string): Promise<void> {
  const user = await User.findById(userId);
  if (!user || user.isBanned) return;
  const today = todayStr();
  const currentDate = (user as unknown as { paymentFailDate?: string }).paymentFailDate || "";
  const currentCount = (user as unknown as { paymentFailCount?: number }).paymentFailCount || 0;
  const newCount = currentDate === today ? currentCount + 1 : 1;
  if (newCount >= MAX_DAILY_FAILURES) {
    await User.findByIdAndUpdate(userId, {
      isBanned: true,
      banReason: "Automated: excessive payment failures",
      paymentFailCount: newCount,
      paymentFailDate: today,
    });
  } else {
    await User.findByIdAndUpdate(userId, { paymentFailCount: newCount, paymentFailDate: today });
  }
}

// ============================================================
// WEBHOOK HANDLER (PeterPay)
// ============================================================
export async function peterpayWebhookHandler(req: Request, res: Response): Promise<void> {
  try {
    const body = req.body;
    console.log("📩 PeterPay Webhook received:", JSON.stringify(body, null, 2));

    const { order_id, payment_status, amount, phone, network } = body;
    const reference = order_id;

    if (!reference || !payment_status) {
      console.error("❌ Webhook missing order_id or payment_status");
      res.status(400).json({ error: "Missing required fields" });
      return;
    }

    // Find transaction by paystackRef (which stores PeterPay order_id)
    let tx = await Transaction.findOne({ paystackRef: reference });
    
    if (tx && tx.status === "pending" && payment_status === "COMPLETED") {
      tx.status = "success";
      if (network) tx.channelProvider = network;
      await tx.save();

      const user = await User.findById(tx.userId);
      if (user) {
        user.txCoins += tx.txAmount;
        await user.save();

        console.log(`✅ Webhook: Credited ${tx.txAmount} SQ to user ${user.email}`);

        notifyOwner(
          `💰 *Payment Confirmed (PeterPay Webhook)*\n\n` +
            `👤 User: \`${user.email}\`\n` +
            `📊 Amount: ${tx.txAmount} SQ (TZS ${tx.tzsAmount})\n` +
            `📱 Provider: ${network || "Unknown"}\n` +
            `🔖 Ref: \`${reference}\`\n` +
            `🏷️ STANY HOSTING`
        ).catch(() => {});
      }
    }

    res.status(200).send("OK");
  } catch (err) {
    console.error("🔥 Webhook error:", err);
    res.status(500).json({ error: "Server error" });
  }
}

// ============================================================
// GET PACKAGES
// ============================================================
router.get("/packages", async (_req, res) => {
  try {
    const packages = await Package.find({ active: true }).sort({ order: 1 }).lean();
    res.json(packages);
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

// ============================================================
// PETERPAY - CHARGE (PACKAGE)
// ============================================================
router.post("/peterpay/charge", authGuard, banCheck, paymentRateLimit, async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      packageId: z.string(),
      phone: z.string().min(9),
      network: z.enum(["M-Pesa", "Tigo", "Airtel", "Halotel"]).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid input" });
      return;
    }

    const { packageId, phone, network } = parsed.data;
    const pkg = await Package.findById(packageId);
    if (!pkg) {
      res.status(404).json({ error: "Package not found" });
      return;
    }

    const user = await User.findById(req.user!._id);
    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    const tzsAmount = pkg.tzsPrice || (pkg.txAmount + pkg.bonusTx) * SQ_RATE;
    if (tzsAmount < 500) {
      res.status(400).json({ error: "Minimum payment is 500 TZS" });
      return;
    }

    const reference = `PP_${Date.now()}_${user._id.toString().slice(-6)}`;

    const result = await peterpay.createPeterPayOrder({
      amount: tzsAmount,
      buyer_phone: phone,
      buyer_name: user.username || user.email,
      network: network || "M-Pesa",
      reference,
    });

    if (result.status === "error") {
      await recordPaymentFailure(req.user!._id.toString());
      res.status(500).json({ error: result.message || "Payment initiation failed" });
      return;
    }

    await Transaction.create({
      userId: user._id,
      type: "topup",
      txAmount: pkg.txAmount + pkg.bonusTx,
      tzsAmount: tzsAmount,
      paystackRef: result.order_id || reference,
      status: "pending",
      provider: "peterpay",
      phone: phone,
      channelProvider: network || "M-Pesa",
    });

    res.json({
      reference: result.order_id || reference,
      message: result.message || "USSD push sent to your phone",
      amount: tzsAmount,
      currency: "TZS",
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Charge failed";
    res.status(400).json({ error: message });
  }
});

// ============================================================
// PETERPAY - CHARGE CUSTOM
// ============================================================
router.post("/peterpay/charge-custom", authGuard, banCheck, paymentRateLimit, async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      txAmount: z.number().min(1),
      phone: z.string().min(9),
      network: z.enum(["M-Pesa", "Tigo", "Airtel", "Halotel"]).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid input" });
      return;
    }

    const { txAmount, phone, network } = parsed.data;
    const tzsAmount = txAmount * SQ_RATE;

    if (tzsAmount < 500) {
      res.status(400).json({ error: "Minimum payment is 500 TZS" });
      return;
    }

    const user = await User.findById(req.user!._id);
    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    const reference = `PPCUST_${Date.now()}_${user._id.toString().slice(-6)}`;

    const result = await peterpay.createPeterPayOrder({
      amount: tzsAmount,
      buyer_phone: phone,
      buyer_name: user.username || user.email,
      network: network || "M-Pesa",
      reference,
    });

    if (result.status === "error") {
      await recordPaymentFailure(req.user!._id.toString());
      res.status(500).json({ error: result.message || "Payment initiation failed" });
      return;
    }

    await Transaction.create({
      userId: user._id,
      type: "topup",
      txAmount: txAmount,
      tzsAmount: tzsAmount,
      paystackRef: result.order_id || reference,
      status: "pending",
      provider: "peterpay",
      phone: phone,
      channelProvider: network || "M-Pesa",
    });

    res.json({
      reference: result.order_id || reference,
      message: result.message || "USSD push sent to your phone",
      amount: tzsAmount,
      currency: "TZS",
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Charge failed";
    res.status(400).json({ error: message });
  }
});

// ============================================================
// PETERPAY - CHECK STATUS (POLLING)
// ============================================================
router.get("/peterpay/status/:reference", authGuard, banCheck, async (req: AuthRequest, res) => {
  try {
    const reference = getParam(req.params.reference);
    const result = await peterpay.getPeterPayStatus(reference);

    if (result.status === "error") {
      res.json({ status: "pending" });
      return;
    }

    if (result.data) {
      const { payment_status, network } = result.data;

      const tx = await Transaction.findOne({
        paystackRef: reference,
        userId: req.user!._id
      });

      if (payment_status === "COMPLETED") {
        if (tx && tx.status === "pending") {
          tx.status = "success";
          if (network) tx.channelProvider = network;
          await tx.save();

          const user = await User.findById(req.user!._id);
          if (user) {
            user.txCoins += tx.txAmount;
            await user.save();

            console.log(`✅ Added ${tx.txAmount} SQ to user ${user.email}`);

            notifyOwner(
              `💰 *Payment Received*\n\n` +
                `👤 User: \`${user.email}\`\n` +
                `📊 Amount: ${tx.txAmount} SQ (TZS ${tx.tzsAmount})\n` +
                `📱 Provider: ${network || "Unknown"}\n` +
                `🔖 Ref: \`${reference}\`\n` +
                `🏷️ STANY HOSTING`
            ).catch(() => {});
          }
        }

        res.json({ status: "success", txAmount: tx?.txAmount || 0 });
        return;
      }

      if (payment_status === "FAILED" || payment_status === "CANCELLED") {
        if (tx && tx.status === "pending") {
          tx.status = "failed";
          await tx.save();
          await recordPaymentFailure(req.user!._id.toString());
        }
        res.json({ status: "failed" });
        return;
      }

      res.json({ status: "pending" });
    } else {
      res.json({ status: "pending" });
    }
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

// ============================================================
// WEBHOOK ENDPOINT
// ============================================================
router.post("/webhook", peterpayWebhookHandler);

// ============================================================
// VERIFY TRANSACTION
// ============================================================
router.get("/verify/:reference", authGuard, banCheck, async (req: AuthRequest, res) => {
  try {
    const reference = getParam(req.params.reference);
    const tx = await Transaction.findOne({
      paystackRef: reference,
      userId: req.user!._id
    });

    if (!tx) {
      res.status(404).json({ error: "Transaction not found" });
      return;
    }

    if (tx.status === "success") {
      res.json({ status: "success", txAmount: tx.txAmount });
      return;
    }
    if (tx.status === "failed") {
      res.json({ status: "failed", txAmount: tx.txAmount });
      return;
    }

    const result = await peterpay.getPeterPayStatus(reference);
    if (result.data?.payment_status === "COMPLETED") {
      tx.status = "success";
      if (result.data.network) tx.channelProvider = result.data.network;
      await tx.save();

      const user = await User.findById(tx.userId);
      if (user) {
        user.txCoins += tx.txAmount;
        await user.save();

        notifyOwner(
          `💰 *Payment Verified*\n\n` +
            `👤 User: \`${user.email}\`\n` +
            `📊 Amount: ${tx.txAmount} SQ (TZS ${tx.tzsAmount})\n` +
            `🔖 Ref: \`${reference}\`\n` +
            `🏷️ STANY HOSTING`
        ).catch(() => {});
      }
      res.json({ status: "success", txAmount: tx.txAmount });
    } else {
      res.json({ status: "pending", txAmount: tx.txAmount });
    }
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

// ============================================================
// MANUAL CONFIRM – EMERGENCY FIX
// ============================================================
router.post("/manual-confirm/:reference", authGuard, banCheck, async (req: AuthRequest, res) => {
  try {
    const reference = getParam(req.params.reference);
    const tx = await Transaction.findOne({
      paystackRef: reference,
      userId: req.user!._id
    });

    if (!tx) {
      res.status(404).json({ error: "Transaction not found" });
      return;
    }

    if (tx.status === "success") {
      res.json({ message: "Already confirmed" });
      return;
    }
    if (tx.status === "failed") {
      res.json({ message: "Transaction failed" });
      return;
    }

    tx.status = "success";
    await tx.save();

    const user = await User.findById(tx.userId);
    if (user) {
      user.txCoins += tx.txAmount;
      await user.save();
    }

    res.json({ message: "Transaction confirmed manually", txAmount: tx.txAmount });
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

// ============================================================
// TRANSACTION HISTORY
// ============================================================
router.get("/history", authGuard, banCheck, async (req: AuthRequest, res) => {
  try {
    const transactions = await Transaction.find({ userId: req.user!._id })
      .sort({ createdAt: -1 })
      .lean();
    res.json(transactions);
  } catch {
    res.status(500).json({ error: "Server error" });
  }
});

// ============================================================
// CONFIG
// ============================================================
router.get("/config", (_req, res) => {
  res.json({
    currency: "TZS",
    currencySymbol: "TSh",
    rate: SQ_RATE,
    minAmount: 500,
  });
});

export default router;