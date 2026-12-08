import express, { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import User from "../models/User.js";
import mongoose from "mongoose";
import { localStore } from "../lib/localStore.js";
import {
  getAllPlansPublic,
  getPlanConfig,
  normalizePlanId,
  normalizeBillingCycle,
  calculatePlanAmountInr,
  calculatePlanAmountPaise,
} from "../config/subscriptionPlans.js";
import {
  getSubscriptionSummary,
  recordPendingCheckoutOrder,
  activatePaidPlanFromVerifiedPayment,
  markPaymentFailed,
  handleDowngradeOrFreeSwitch,
  cancelUserSubscription,
  resumeUserSubscription,
  findPaymentTransaction,
} from "../services/subscriptionService.js";
import {
  getPublicGatewayStatus,
  getPublicKeyId,
  createRazorpayOrder,
  verifyCheckoutSignature,
  verifyWebhookSignature,
} from "../services/razorpayService.js";

const router = Router();

/**
 * Public: Get LearnView subscription plans, pricing (INR), limits, and gateway status.
 */
router.get("/plans", (_req, res) => {
  res.json({
    currency: "INR",
    currencySymbol: "₹",
    plans: getAllPlansPublic(),
    gateway: getPublicGatewayStatus(),
  });
});

/**
 * Razorpay Webhook endpoint (signature verified with RAZORPAY_WEBHOOK_SECRET).
 * Accepts raw body or parsed JSON (checks rawBody saved in index.js middleware or serialized JSON fallback).
 */
router.post("/webhook", express.json(), async (req, res) => {
  try {
    const signature = req.headers["x-razorpay-signature"];
    const rawBody = req.rawBody || JSON.stringify(req.body || {});
    const isValid = verifyWebhookSignature({ rawBody, signature });

    if (!isValid) {
      return res.status(400).json({ error: "Invalid Razorpay webhook signature" });
    }

    const event = req.body || {};
    const eventType = event.event || "";
    const paymentEntity = event?.payload?.payment?.entity || {};
    const orderId = paymentEntity.order_id || null;
    const paymentId = paymentEntity.id || null;

    if (eventType === "payment.captured" || eventType === "order.paid") {
      const tx = await findPaymentTransaction({ razorpayOrderId: orderId, razorpayPaymentId: paymentId });
      const userId = tx?.userId || paymentEntity?.notes?.userId;
      const planId = tx?.planId || paymentEntity?.notes?.planId;
      const billingCycle = tx?.billingCycle || paymentEntity?.notes?.billingCycle || "monthly";

      if (userId && planId) {
        await activatePaidPlanFromVerifiedPayment({
          userId,
          planId,
          billingCycle,
          razorpayOrderId: orderId,
          razorpayPaymentId: paymentId,
          amountPaise: paymentEntity.amount,
          signatureVerified: true,
          webhookEventId: event.id || `${eventType}:${paymentId}`,
        });
      }
    } else if (eventType === "payment.failed") {
      const tx = await findPaymentTransaction({ razorpayOrderId: orderId, razorpayPaymentId: paymentId });
      await markPaymentFailed({
        userId: tx?.userId || paymentEntity?.notes?.userId,
        razorpayOrderId: orderId,
        razorpayPaymentId: paymentId,
        reason: paymentEntity.error_description || "Payment failed via webhook",
      });
    }

    return res.json({ received: true });
  } catch (err) {
    console.error("Razorpay webhook error:", err);
    return res.status(500).json({ error: "Webhook processing error" });
  }
});

// Authenticated subscription endpoints
router.use(requireAuth);

router.get("/me", async (req, res) => {
  try {
    const summary = await getSubscriptionSummary(req.userId);
    res.json(summary);
  } catch (err) {
    console.error("GET /subscriptions/me error:", err);
    res.status(500).json({ error: "Failed to load subscription details" });
  }
});

router.post("/change-plan", async (req, res) => {
  try {
    const { planId, billingCycle = "monthly", immediate = false } = req.body || {};
    const cleanPlan = normalizePlanId(planId);
    const cleanCycle = normalizeBillingCycle(billingCycle) || "monthly";
    if (!cleanPlan) {
      return res.status(400).json({ error: "Invalid planId. Choose free, pro, or premium." });
    }

    if (cleanPlan !== "free") {
      const currentSummary = await getSubscriptionSummary(req.userId);
      const currentId = currentSummary.subscription.planId;
      if (currentId !== cleanPlan || cleanPlan === "premium") {
        // Upgrades / paid plan changes must go through verified Razorpay checkout
        return res.status(402).json({
          error: "Paid plans require verified payment checkout.",
          code: "CHECKOUT_REQUIRED",
          planId: cleanPlan,
          billingCycle: cleanCycle,
          amountInr: calculatePlanAmountInr(cleanPlan, cleanCycle),
          gateway: getPublicGatewayStatus(),
        });
      }
    }

    await handleDowngradeOrFreeSwitch({
      userId: req.userId,
      targetPlanId: cleanPlan,
      billingCycle: cleanCycle,
      immediate: Boolean(immediate),
    });

    const summary = await getSubscriptionSummary(req.userId);
    res.json({
      success: true,
      message:
        cleanPlan === "free"
          ? "Plan updated to Free tier."
          : `Plan change to ${getPlanConfig(cleanPlan).name} scheduled.`,
      ...summary,
    });
  } catch (err) {
    res.status(err.statusCode || 500).json({
      error: err.message || "Failed to update subscription plan",
      code: err.code,
    });
  }
});

router.post("/checkout/create-order", async (req, res) => {
  try {
    const { planId, billingCycle = "monthly" } = req.body || {};
    const cleanPlan = normalizePlanId(planId);
    const cleanCycle = normalizeBillingCycle(billingCycle);

    if (!cleanPlan || cleanPlan === "free") {
      return res.status(400).json({ error: "Select a paid plan (pro or premium) for checkout." });
    }
    if (!cleanCycle) {
      return res.status(400).json({ error: "Select monthly or yearly billing cycle." });
    }

    const amountInr = calculatePlanAmountInr(cleanPlan, cleanCycle);
    const amountPaise = calculatePlanAmountPaise(cleanPlan, cleanCycle);
    const receipt = `lv_${String(req.userId).slice(-8)}_${Date.now()}`;

    const order = await createRazorpayOrder({
      amountPaise,
      currency: "INR",
      receipt,
      notes: {
        userId: String(req.userId),
        planId: cleanPlan,
        billingCycle: cleanCycle,
      },
    });

    await recordPendingCheckoutOrder({
      userId: req.userId,
      planId: cleanPlan,
      billingCycle: cleanCycle,
      razorpayOrderId: order.id,
      amountInr,
      amountPaise,
      receipt,
    });

    let userInfo = null;
    if (mongoose.connection.readyState === 1 && mongoose.Types.ObjectId.isValid(String(req.userId))) {
      userInfo = await User.findById(req.userId).select({ name: 1, email: 1 }).lean();
    } else {
      userInfo = localStore.getUserById?.(req.userId) || null;
    }

    res.json({
      success: true,
      keyId: getPublicKeyId(),
      orderId: order.id,
      amount: order.amount,
      amountInr,
      currency: order.currency || "INR",
      planId: cleanPlan,
      planName: getPlanConfig(cleanPlan).name,
      billingCycle: cleanCycle,
      prefill: {
        name: userInfo?.name || "LearnView Student",
        email: userInfo?.email || "",
      },
    });
  } catch (err) {
    res.status(err.statusCode || 500).json({
      error: err.message || "Failed to initialize payment order",
      code: err.code || "ORDER_CREATION_ERROR",
      gateway: getPublicGatewayStatus(),
    });
  }
});

router.post("/checkout/verify", async (req, res) => {
  try {
    const {
      razorpay_order_id: orderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: signature,
      planId,
      billingCycle = "monthly",
    } = req.body || {};

    if (!orderId || !paymentId || !signature) {
      return res.status(400).json({
        error: "Missing Razorpay verification fields (order_id, payment_id, signature).",
        code: "MISSING_PAYMENT_PROOF",
      });
    }

    const signatureValid = verifyCheckoutSignature({ orderId, paymentId, signature });
    if (!signatureValid) {
      await markPaymentFailed({
        userId: req.userId,
        razorpayOrderId: orderId,
        razorpayPaymentId: paymentId,
        reason: "HMAC signature verification failed",
      });
      return res.status(400).json({
        error: "Payment signature verification failed. Plan was not activated.",
        code: "INVALID_PAYMENT_SIGNATURE",
      });
    }

    const existingOrder = await findPaymentTransaction({ razorpayOrderId: orderId });
    const resolvedPlan = normalizePlanId(existingOrder?.planId || planId);
    const resolvedCycle = normalizeBillingCycle(existingOrder?.billingCycle || billingCycle) || "monthly";

    if (!resolvedPlan || resolvedPlan === "free") {
      return res.status(400).json({ error: "Could not resolve purchased plan for this order." });
    }

    const result = await activatePaidPlanFromVerifiedPayment({
      userId: req.userId,
      planId: resolvedPlan,
      billingCycle: resolvedCycle,
      razorpayOrderId: orderId,
      razorpayPaymentId: paymentId,
      amountPaise: existingOrder?.amountPaise,
      signatureVerified: true,
    });

    const summary = await getSubscriptionSummary(req.userId);
    res.json({
      success: true,
      alreadyProcessed: result.alreadyProcessed,
      message: `${getPlanConfig(resolvedPlan).name} plan activated successfully!`,
      ...summary,
    });
  } catch (err) {
    res.status(err.statusCode || 500).json({
      error: err.message || "Payment verification failed",
      code: err.code,
    });
  }
});

router.post("/checkout/failure", async (req, res) => {
  try {
    const { orderId, paymentId, reason } = req.body || {};
    await markPaymentFailed({
      userId: req.userId,
      razorpayOrderId: orderId || null,
      razorpayPaymentId: paymentId || null,
      reason: reason || "Checkout dismissed or payment failed",
    });
    const summary = await getSubscriptionSummary(req.userId);
    res.json({
      recorded: true,
      ...summary,
    });
  } catch {
    res.status(500).json({ error: "Unable to record payment status" });
  }
});

router.post("/cancel", async (req, res) => {
  try {
    const { immediate = false } = req.body || {};
    const result = await cancelUserSubscription(req.userId, { immediate: Boolean(immediate) });
    const summary = await getSubscriptionSummary(req.userId);
    res.json({
      success: true,
      message: result.message,
      ...summary,
    });
  } catch (err) {
    res.status(err.statusCode || 500).json({ error: err.message || "Unable to cancel subscription" });
  }
});

router.post("/resume", async (req, res) => {
  try {
    await resumeUserSubscription(req.userId);
    const summary = await getSubscriptionSummary(req.userId);
    res.json({
      success: true,
      message: "Subscription auto-renewal resumed.",
      ...summary,
    });
  } catch (err) {
    res.status(err.statusCode || 500).json({ error: err.message || "Unable to resume subscription" });
  }
});

export default router;
