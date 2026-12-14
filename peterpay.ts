import axios from "axios";
import { logger } from "../logger.js";

// ============================================
// PETERPAY CONFIGURATION
// ============================================
const PETERPAY_API_URL = process.env.PETERPAY_API_URL || "https://api.peterpay.link/v1";
const PETERPAY_API_KEY = process.env.PETERPAY_API_KEY || "";
const PETERPAY_API_SECRET = process.env.PETERPAY_API_SECRET || "";
const SQ_RATE = 50; // 1 SQ = 50 TZS

// ============================================
// INTERFACES
// ============================================
export interface PeterPayOrderResponse {
  status: "success" | "error";
  order_id?: string;
  message?: string;
}

export interface PeterPayStatusResponse {
  status: "success" | "error";
  data?: {
    order_id: string;
    payment_status: "PENDING" | "COMPLETED" | "FAILED" | "CANCELLED";
    amount: number;
    net_amount: number;
    phone: string;
    network: string;
    created_at: string;
  };
}

export interface PeterPayBalanceResponse {
  status: "success" | "error";
  data?: {
    name: string;
    balance: number;
    currency: string;
    tier: string;
  };
}

export interface PeterPayPayoutResponse {
  status: "success" | "error";
  reference?: string;
  message?: string;
}

// ============================================================
// 1. CREATE ORDER (Push Checkout)
// ============================================================
export async function createPeterPayOrder(data: {
  amount: number;
  buyer_phone: string;
  buyer_name?: string;
  network?: "M-Pesa" | "Tigo" | "Airtel" | "Halotel";
  reference?: string;
}): Promise<PeterPayOrderResponse> {
  try {
    if (!PETERPAY_API_KEY) {
      logger.error("❌ PeterPay API key not configured");
      return {
        status: "error",
        message: "Payment system not configured"
      };
    }

    // Clean phone number
    let phone = data.buyer_phone.replace(/\D/g, "");
    if (!phone.startsWith("255")) {
      if (phone.startsWith("0")) {
        phone = "255" + phone.slice(1);
      } else if (phone.startsWith("+255")) {
        phone = phone.slice(1);
      } else {
        phone = "255" + phone;
      }
    }

    const payload = {
      amount: data.amount,
      buyer_phone: phone,
      buyer_name: data.buyer_name || "Customer",
      network: data.network || "M-Pesa",
    };

    logger.info(`📤 Creating PeterPay order: ${JSON.stringify(payload)}`);

    const response = await axios.post(
      `${PETERPAY_API_URL}/create_order`,
      payload,
      {
        headers: {
          "X-API-KEY": PETERPAY_API_KEY,
          "Content-Type": "application/json",
          "Accept": "application/json",
          "User-Agent": "STANY-Hosting/1.0"
        },
        timeout: 30000
      }
    );

    logger.info(`📥 PeterPay response: ${JSON.stringify(response.data)}`);

    if (response.data?.status === "success") {
      logger.info(`✅ PeterPay order created: ${response.data.order_id}`);
      return {
        status: "success",
        order_id: response.data.order_id,
        message: response.data.message || "USSD push sent to customer"
      };
    }

    logger.error("❌ PeterPay order creation failed:", response.data);
    return {
      status: "error",
      message: response.data?.message || "Payment initiation failed"
    };

  } catch (error: any) {
    logger.error("❌ PeterPay order error:", error.message);
    if (error.response) {
      logger.error("Response data:", error.response.data);
      logger.error("Response status:", error.response.status);
    }
    return {
      status: "error",
      message: error.response?.data?.message || error.message || "Payment service error"
    };
  }
}

// ============================================================
// 2. GET ORDER STATUS
// ============================================================
export async function getPeterPayStatus(orderId: string): Promise<PeterPayStatusResponse> {
  try {
    if (!PETERPAY_API_KEY) {
      logger.error("❌ PeterPay API key not configured");
      return {
        status: "error",
        message: "Payment system not configured"
      };
    }

    logger.info(`📤 Checking PeterPay status: ${orderId}`);

    const response = await axios.post(
      `${PETERPAY_API_URL}/order_status`,
      { order_id: orderId },
      {
        headers: {
          "X-API-KEY": PETERPAY_API_KEY,
          "Content-Type": "application/json",
          "Accept": "application/json"
        },
        timeout: 30000
      }
    );

    logger.info(`📥 PeterPay status response: ${JSON.stringify(response.data)}`);

    if (response.data?.status === "success") {
      return {
        status: "success",
        data: response.data.data
      };
    }

    return {
      status: "error",
      message: response.data?.message || "Status check failed"
    };

  } catch (error: any) {
    logger.error("❌ PeterPay status error:", error.message);
    if (error.response) {
      logger.error("Response data:", error.response.data);
      logger.error("Response status:", error.response.status);
    }
    return {
      status: "error",
      message: error.response?.data?.message || error.message || "Status service error"
    };
  }
}

// ============================================================
// 3. CHECK BALANCE
// ============================================================
export async function getPeterPayBalance(): Promise<PeterPayBalanceResponse> {
  try {
    if (!PETERPAY_API_KEY) {
      logger.error("❌ PeterPay API key not configured");
      return {
        status: "error",
        message: "Payment system not configured"
      };
    }

    logger.info("📤 Checking PeterPay balance");

    const response = await axios.post(
      `${PETERPAY_API_URL}/balance_check`,
      {},
      {
        headers: {
          "X-API-KEY": PETERPAY_API_KEY,
          "Content-Type": "application/json",
          "Accept": "application/json"
        },
        timeout: 30000
      }
    );

    logger.info(`📥 PeterPay balance response: ${JSON.stringify(response.data)}`);

    if (response.data?.status === "success") {
      return {
        status: "success",
        data: response.data.data
      };
    }

    return {
      status: "error",
      message: response.data?.message || "Balance check failed"
    };

  } catch (error: any) {
    logger.error("❌ PeterPay balance error:", error.message);
    return {
      status: "error",
      message: error.response?.data?.message || error.message || "Balance service error"
    };
  }
}

// ============================================================
// 4. DIRECT PAYOUT (B2C)
// ============================================================
export async function directPeterPayPayout(data: {
  amount: number;
  recipient_phone: string;
  network?: "M-Pesa" | "Tigo" | "Airtel" | "Halotel";
  reason?: string;
}): Promise<PeterPayPayoutResponse> {
  try {
    if (!PETERPAY_API_KEY) {
      logger.error("❌ PeterPay API key not configured");
      return {
        status: "error",
        message: "Payment system not configured"
      };
    }

    // Clean phone number
    let phone = data.recipient_phone.replace(/\D/g, "");
    if (!phone.startsWith("255")) {
      if (phone.startsWith("0")) {
        phone = "255" + phone.slice(1);
      } else if (phone.startsWith("+255")) {
        phone = phone.slice(1);
      } else {
        phone = "255" + phone;
      }
    }

    const payload = {
      amount: data.amount,
      recipient_phone: phone,
      network: data.network || "M-Pesa",
      reason: data.reason || "Payout"
    };

    logger.info(`📤 Sending PeterPay payout: ${JSON.stringify(payload)}`);

    const response = await axios.post(
      `${PETERPAY_API_URL}/direct_pay`,
      payload,
      {
        headers: {
          "X-API-KEY": PETERPAY_API_KEY,
          "Content-Type": "application/json",
          "Accept": "application/json"
        },
        timeout: 30000
      }
    );

    logger.info(`📥 PeterPay payout response: ${JSON.stringify(response.data)}`);

    if (response.data?.status === "success") {
      return {
        status: "success",
        reference: response.data.reference,
        message: response.data.message || "Payout successful"
      };
    }

    return {
      status: "error",
      message: response.data?.message || "Payout failed"
    };

  } catch (error: any) {
    logger.error("❌ PeterPay payout error:", error.message);
    if (error.response) {
      logger.error("Response data:", error.response.data);
      logger.error("Response status:", error.response.status);
    }
    return {
      status: "error",
      message: error.response?.data?.message || error.message || "Payout service error"
    };
  }
}

// ============================================================
// 5. VERIFY WEBHOOK SIGNATURE (HMAC SHA256)
// ============================================================
export function verifyPeterPayWebhook(payload: string, signature: string): boolean {
  try {
    if (!PETERPAY_API_SECRET) {
      logger.warn("⚠️ PeterPay API secret not configured, skipping signature verification");
      return true; // Skip verification if secret not set (dev mode)
    }

    const crypto = require("crypto");
    const calculated = crypto
      .createHmac("sha256", PETERPAY_API_SECRET)
      .update(payload)
      .digest("hex");

    const isValid = calculated === signature;
    if (isValid) {
      logger.info("✅ PeterPay webhook signature verified");
    } else {
      logger.warn("❌ PeterPay webhook signature mismatch");
    }
    return isValid;

  } catch (error) {
    logger.error("❌ Webhook verification error:", error);
    return false;
  }
}

// ============================================================
// 6. HANDLE WEBHOOK PAYLOAD
// ============================================================
export async function handlePeterPayWebhook(payload: any): Promise<boolean> {
  try {
    logger.info("📩 Processing PeterPay webhook:", JSON.stringify(payload, null, 2));

    const { order_id, payment_status, amount, phone, network } = payload;

    if (!order_id || !payment_status) {
      logger.warn("⚠️ PeterPay webhook: Missing order_id or payment_status");
      return false;
    }

    // Import models dynamically to avoid circular dependency
    const { Transaction } = await import("../models/Transaction.js");
    const { User } = await import("../models/User.js");
    const { notifyOwner } = await import("./notify.js");

    const transaction = await Transaction.findOne({
      $or: [{ paystackRef: order_id }, { speedpesaRef: order_id }]
    });

    if (!transaction) {
      logger.warn(`⚠️ PeterPay webhook: Transaction not found: ${order_id}`);
      return false;
    }

    if (transaction.status !== "pending") {
      logger.info(`ℹ️ PeterPay webhook: Transaction already ${transaction.status}: ${order_id}`);
      return true;
    }

    if (payment_status === "COMPLETED") {
      transaction.status = "success";
      if (network) transaction.channelProvider = network;
      await transaction.save();

      const user = await User.findById(transaction.userId);
      if (user) {
        user.txCoins += transaction.txAmount;
        await user.save();

        const amountTsh = transaction.txAmount * SQ_RATE;
        const message = `✅ PAYMENT CONFIRMATION (PeterPay)\n\n` +
          `👤 User: ${user.email}\n` +
          `📊 Amount: ${transaction.txAmount} SQ (TZS ${amountTsh.toLocaleString()})\n` +
          `📱 Provider: ${network || "Unknown"}\n` +
          `🔖 Ref: ${order_id}\n` +
          `🏷️ STANY HOSTING`;

        await notifyOwner(message);
        logger.info(`✅ PeterPay payment successful: ${order_id}`);
        return true;
      }
    } else if (payment_status === "FAILED" || payment_status === "CANCELLED") {
      transaction.status = "failed";
      await transaction.save();
      logger.info(`❌ PeterPay payment failed: ${order_id}`);
      return true;
    }

    return true;

  } catch (error: any) {
    logger.error("❌ PeterPay webhook error:", error.message);
    return false;
  }
}

// ============================================================
// EXPORTS
// ============================================================
export default {
  createPeterPayOrder,
  getPeterPayStatus,
  getPeterPayBalance,
  directPeterPayPayout,
  verifyPeterPayWebhook,
  handlePeterPayWebhook,
  SQ_RATE
};