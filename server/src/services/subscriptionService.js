import mongoose from "mongoose";
import Subscription from "../models/Subscription.js";
import UsageRecord from "../models/UsageRecord.js";
import PaymentTransaction from "../models/PaymentTransaction.js";
import { localStore } from "../lib/localStore.js";
import {
  getPlanConfig,
  getAllPlansPublic,
  normalizePlanId,
  normalizeBillingCycle,
  calculatePlanAmountInr,
  calculatePlanAmountPaise,
  comparePlanRank,
} from "../config/subscriptionPlans.js";
import { getPublicGatewayStatus } from "./razorpayService.js";

function isDbConnected() {
  return mongoose.connection.readyState === 1;
}

function addDays(date, days) {
  const d = new Date(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

export function getUsagePeriodWindow(referenceDate = new Date()) {
  const now = new Date(referenceDate);
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  const periodStart = new Date(Date.UTC(year, month, 1, 0, 0, 0, 0));
  const periodEnd = new Date(Date.UTC(year, month + 1, 1, 0, 0, 0, 0));
  const periodKey = `${year}-${String(month + 1).padStart(2, "0")}`;
  return { periodKey, periodStart, periodEnd };
}

function isObjectIdLike(id) {
  return mongoose.Types.ObjectId.isValid(String(id || ""));
}

async function saveSubscriptionState(userId, patch) {
  if (isDbConnected() && isObjectIdLike(userId)) {
    return Subscription.findOneAndUpdate(
      { userId },
      { $set: patch },
      { new: true, upsert: true }
    ).lean();
  }
  return localStore.upsertSubscription(userId, patch);
}

/**
 * Resolve stored subscription and automatically apply expiration/scheduled downgrades.
 */
export async function getOrProvisionSubscription(userId) {
  if (!userId) {
    throw new Error("userId is required to resolve subscription");
  }

  let sub = null;
  if (isDbConnected() && isObjectIdLike(userId)) {
    sub = await Subscription.findOne({ userId }).lean();
    if (!sub) {
      sub = await Subscription.create({
        userId,
        planId: "free",
        billingCycle: "monthly",
        status: "active",
        currentPeriodStart: new Date(),
        currentPeriodEnd: null,
      });
      sub = sub.toObject();
    }
  } else {
    sub = localStore.getSubscription(userId);
    if (!sub) {
      sub = localStore.upsertSubscription(userId, {
        planId: "free",
        billingCycle: "monthly",
        status: "active",
        currentPeriodStart: new Date().toISOString(),
        currentPeriodEnd: null,
      });
    }
  }

  // Handle period expiration / scheduled end-of-period downgrade for paid plans
  if (sub.planId !== "free" && sub.currentPeriodEnd) {
    const now = new Date();
    const end = new Date(sub.currentPeriodEnd);
    if (now > end && (sub.status === "active" || sub.status === "cancelled")) {
      const nextPlan = sub.scheduledPlanId || "free";
      const nextCycle = sub.scheduledBillingCycle || "monthly";
      const downgradedToFree = nextPlan === "free";

      sub = await saveSubscriptionState(userId, {
        planId: downgradedToFree ? "free" : nextPlan,
        billingCycle: downgradedToFree ? "monthly" : nextCycle,
        status: downgradedToFree && !sub.cancelAtPeriodEnd && !sub.scheduledPlanId ? "expired" : "active",
        currentPeriodStart: now,
        currentPeriodEnd: downgradedToFree ? null : end,
        cancelAtPeriodEnd: false,
        scheduledPlanId: null,
        scheduledBillingCycle: null,
        metadata: {
          ...(sub.metadata || {}),
          previousPlanId: sub.planId,
          transitionReason: sub.cancelAtPeriodEnd
            ? "cancelled_at_period_end"
            : sub.scheduledPlanId
            ? "scheduled_downgrade"
            : "period_expired",
          transitionedAt: now.toISOString(),
        },
      });
    }
  }

  return sub;
}

export function resolveEffectivePlanId(subscription) {
  if (!subscription) return "free";
  const planId = normalizePlanId(subscription.planId) || "free";
  if (planId === "free") return "free";

  const now = new Date();
  const hasEnded = subscription.currentPeriodEnd
    ? now > new Date(subscription.currentPeriodEnd)
    : false;

  if (subscription.status === "active" && !hasEnded) {
    return planId;
  }
  if (subscription.status === "cancelled" && subscription.cancelAtPeriodEnd && !hasEnded) {
    return planId;
  }
  return "free";
}

export async function getUsageForCurrentPeriod(userId) {
  const { periodKey, periodStart, periodEnd } = getUsagePeriodWindow();
  let rec = null;

  if (isDbConnected() && isObjectIdLike(userId)) {
    rec = await UsageRecord.findOne({ userId, periodKey }).lean();
    if (!rec) {
      try {
        const created = await UsageRecord.create({
          userId,
          periodKey,
          periodStart,
          periodEnd,
          aiNotes: 0,
          aiChat: 0,
          aiQuiz: 0,
          documentUploads: 0,
          processedKeys: [],
        });
        rec = created.toObject();
      } catch (err) {
        if (err?.code === 11000) {
          rec = await UsageRecord.findOne({ userId, periodKey }).lean();
        } else {
          throw err;
        }
      }
    }
  } else {
    rec = localStore.getUsageRecord(userId, periodKey);
    if (!rec) {
      rec = localStore.upsertUsageRecord(userId, periodKey, {
        periodStart: periodStart.toISOString(),
        periodEnd: periodEnd.toISOString(),
      });
    }
  }

  return {
    periodKey,
    periodStart,
    periodEnd,
    aiNotes: Number(rec?.aiNotes || 0),
    aiChat: Number(rec?.aiChat || 0),
    aiQuiz: Number(rec?.aiQuiz || 0),
    documentUploads: Number(rec?.documentUploads || 0),
    processedKeys: Array.isArray(rec?.processedKeys) ? rec.processedKeys : [],
  };
}

const FEATURE_META = {
  aiNotes: {
    label: "AI Smart Notes Generations",
    recommendedUpgrade: "pro",
  },
  aiChat: {
    label: "AI Study Assistant Messages",
    recommendedUpgrade: "pro",
  },
  aiQuiz: {
    label: "AI Practice Quiz Generations",
    recommendedUpgrade: "pro",
  },
  documentUploads: {
    label: "Study Document Uploads",
    recommendedUpgrade: "pro",
  },
};

export async function checkFeatureEntitlement(userId, featureKey) {
  const subscription = await getOrProvisionSubscription(userId);
  const effectivePlanId = resolveEffectivePlanId(subscription);
  const plan = getPlanConfig(effectivePlanId);

  if (featureKey === "studyAnalytics") {
    return {
      allowed: true,
      featureKey,
      planId: effectivePlanId,
      planName: plan.name,
      analyticsLevel: plan.limits.studyAnalyticsLevel,
      unlimited: true,
    };
  }

  const limit = plan.limits[featureKey];
  const usage = await getUsageForCurrentPeriod(userId);
  const used = Number(usage[featureKey] || 0);
  const unlimited = limit === -1 || limit === null || limit === undefined;
  const remaining = unlimited ? null : Math.max(0, limit - used);
  const allowed = unlimited ? true : used < limit;

  const meta = FEATURE_META[featureKey] || {
    label: featureKey,
    recommendedUpgrade: effectivePlanId === "free" ? "pro" : "premium",
  };
  const nextUpgrade =
    effectivePlanId === "free" ? "pro" : effectivePlanId === "pro" ? "premium" : null;

  return {
    allowed,
    featureKey,
    featureLabel: meta.label,
    planId: effectivePlanId,
    planName: plan.name,
    status: subscription.status,
    limit: unlimited ? null : limit,
    unlimited,
    used,
    remaining,
    periodKey: usage.periodKey,
    resetAt: usage.periodEnd,
    recommendedUpgradePlan: nextUpgrade,
  };
}

export async function recordFeatureUsage(userId, featureKey, { idempotencyKey = null } = {}) {
  const validFields = new Set(["aiNotes", "aiChat", "aiQuiz", "documentUploads"]);
  if (!validFields.has(featureKey)) return null;

  const { periodKey, periodStart, periodEnd } = getUsagePeriodWindow();
  const cleanKey = idempotencyKey ? `${featureKey}:${String(idempotencyKey).slice(0, 120)}` : null;

  if (isDbConnected() && isObjectIdLike(userId)) {
    await getUsageForCurrentPeriod(userId);
    if (cleanKey) {
      const updated = await UsageRecord.findOneAndUpdate(
        {
          userId,
          periodKey,
          processedKeys: { $ne: cleanKey },
        },
        {
          $inc: { [featureKey]: 1 },
          $push: {
            processedKeys: {
              $each: [cleanKey],
              $slice: -100,
            },
          },
        },
        { new: true }
      ).lean();
      if (updated) return updated;
      return UsageRecord.findOne({ userId, periodKey }).lean();
    }

    return UsageRecord.findOneAndUpdate(
      { userId, periodKey },
      { $inc: { [featureKey]: 1 } },
      { new: true, upsert: true }
    ).lean();
  }

  return localStore.upsertUsageRecord(userId, periodKey, (rec) => {
    const keys = Array.isArray(rec.processedKeys) ? [...rec.processedKeys] : [];
    if (cleanKey && keys.includes(cleanKey)) {
      return rec;
    }
    const nextKeys = cleanKey ? [...keys, cleanKey].slice(-100) : keys;
    return {
      ...rec,
      periodStart: rec.periodStart || periodStart.toISOString(),
      periodEnd: rec.periodEnd || periodEnd.toISOString(),
      [featureKey]: Number(rec[featureKey] || 0) + 1,
      processedKeys: nextKeys,
    };
  });
}

export async function getSubscriptionSummary(userId) {
  const subscription = await getOrProvisionSubscription(userId);
  const effectivePlanId = resolveEffectivePlanId(subscription);
  const plan = getPlanConfig(effectivePlanId);
  const storedPlan = getPlanConfig(subscription.planId);
  const usage = await getUsageForCurrentPeriod(userId);

  const buildQuota = (key) => {
    const limit = plan.limits[key];
    const unlimited = limit === -1;
    const used = Number(usage[key] || 0);
    return {
      used,
      limit: unlimited ? null : limit,
      unlimited,
      remaining: unlimited ? null : Math.max(0, limit - used),
      percentUsed: unlimited ? 0 : Math.min(100, Math.round((used / Math.max(1, limit)) * 100)),
    };
  };

  let transactions = [];
  if (isDbConnected() && isObjectIdLike(userId)) {
    transactions = await PaymentTransaction.find({ userId })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();
  } else {
    transactions = localStore.getPaymentTransactions(userId, 20);
  }

  return {
    subscription: {
      planId: effectivePlanId,
      storedPlanId: subscription.planId,
      planName: plan.name,
      storedPlanName: storedPlan.name,
      billingCycle: subscription.billingCycle || "monthly",
      status: subscription.status,
      currentPeriodStart: subscription.currentPeriodStart,
      currentPeriodEnd: subscription.currentPeriodEnd,
      cancelAtPeriodEnd: Boolean(subscription.cancelAtPeriodEnd),
      cancelledAt: subscription.cancelledAt || null,
      scheduledPlanId: subscription.scheduledPlanId || null,
      scheduledBillingCycle: subscription.scheduledBillingCycle || null,
      gateway: subscription.gateway || "none",
      lastOrderId: subscription.lastOrderId || null,
      lastPaymentId: subscription.lastPaymentId || null,
    },
    plan,
    usage: {
      periodKey: usage.periodKey,
      periodStart: usage.periodStart,
      periodEnd: usage.periodEnd,
      quotas: {
        aiNotes: buildQuota("aiNotes"),
        aiChat: buildQuota("aiChat"),
        aiQuiz: buildQuota("aiQuiz"),
        documentUploads: buildQuota("documentUploads"),
      },
      studyAnalyticsLevel: plan.limits.studyAnalyticsLevel,
    },
    gateway: getPublicGatewayStatus(),
    plans: getAllPlansPublic(),
    transactions,
  };
}

export async function createPaymentTransactionRecord(doc) {
  if (isDbConnected() && isObjectIdLike(doc.userId)) {
    const created = await PaymentTransaction.create(doc);
    return created.toObject();
  }
  return localStore.createPaymentTransaction(doc);
}

export async function findPaymentTransaction({ razorpayOrderId, razorpayPaymentId }) {
  if (isDbConnected()) {
    const clauses = [];
    if (razorpayPaymentId) clauses.push({ razorpayPaymentId });
    if (razorpayOrderId) clauses.push({ razorpayOrderId });
    if (!clauses.length) return null;
    return PaymentTransaction.findOne({ $or: clauses }).lean();
  }
  return localStore.findPaymentByOrderOrPaymentId({ razorpayOrderId, razorpayPaymentId });
}

export async function updatePaymentTransactionRecord(match, patch) {
  if (isDbConnected()) {
    return PaymentTransaction.findOneAndUpdate(match, { $set: patch }, { new: true }).lean();
  }
  return localStore.updatePaymentTransaction(match, patch);
}

export async function activatePaidPlanFromVerifiedPayment({
  userId,
  planId,
  billingCycle = "monthly",
  razorpayOrderId,
  razorpayPaymentId,
  amountPaise,
  signatureVerified = false,
  webhookEventId = null,
}) {
  const cleanPlan = normalizePlanId(planId);
  const cleanCycle = normalizeBillingCycle(billingCycle) || "monthly";
  if (!cleanPlan || cleanPlan === "free") {
    throw new Error("Verified payment activation requires a paid plan (pro or premium).");
  }

  // Strict cryptographic gate: never activate a paid plan without verification
  if (!signatureVerified) {
    const err = new Error("Refusing to activate paid plan without verified Razorpay signature.");
    err.statusCode = 400;
    err.code = "UNVERIFIED_PAYMENT";
    throw err;
  }

  // Idempotency guard on paymentId
  if (razorpayPaymentId) {
    const existingByPay = await findPaymentTransaction({ razorpayPaymentId });
    if (existingByPay && existingByPay.status === "paid") {
      const sub = await getOrProvisionSubscription(existingByPay.userId || userId);
      return {
        alreadyProcessed: true,
        subscription: sub,
        transaction: existingByPay,
      };
    }
  }

  const expectedPaise = calculatePlanAmountPaise(cleanPlan, cleanCycle);
  const amountInr = calculatePlanAmountInr(cleanPlan, cleanCycle);
  const finalPaise = Number.isFinite(amountPaise) ? amountPaise : expectedPaise;
  if (finalPaise < expectedPaise) {
    const err = new Error("Paid amount does not match configured plan price.");
    err.statusCode = 400;
    err.code = "AMOUNT_MISMATCH";
    throw err;
  }

  const existingOrderTx = razorpayOrderId
    ? await findPaymentTransaction({ razorpayOrderId })
    : null;

  let tx;
  if (existingOrderTx) {
    tx = await updatePaymentTransactionRecord(
      { _id: existingOrderTx._id },
      {
        razorpayPaymentId: razorpayPaymentId || existingOrderTx.razorpayPaymentId,
        signatureVerified: true,
        status: "paid",
        webhookEventId: webhookEventId || existingOrderTx.webhookEventId || null,
      }
    );
  } else {
    tx = await createPaymentTransactionRecord({
      userId,
      planId: cleanPlan,
      billingCycle: cleanCycle,
      amountInr,
      amountPaise: finalPaise,
      currency: "INR",
      gateway: "razorpay",
      razorpayOrderId: razorpayOrderId || `order_${Date.now()}`,
      razorpayPaymentId,
      signatureVerified: true,
      status: "paid",
      webhookEventId,
    });
  }

  const now = new Date();
  const periodDays = cleanCycle === "yearly" ? 365 : 30;
  const periodEnd = addDays(now, periodDays);

  const subscription = await saveSubscriptionState(userId, {
    planId: cleanPlan,
    billingCycle: cleanCycle,
    status: "active",
    currentPeriodStart: now,
    currentPeriodEnd: periodEnd,
    cancelAtPeriodEnd: false,
    cancelledAt: null,
    scheduledPlanId: null,
    scheduledBillingCycle: null,
    gateway: "razorpay",
    lastOrderId: razorpayOrderId || null,
    lastPaymentId: razorpayPaymentId || null,
    pendingOrderId: null,
    pendingPlanId: null,
    pendingBillingCycle: null,
  });

  return {
    alreadyProcessed: false,
    subscription,
    transaction: tx,
  };
}

export async function recordPendingCheckoutOrder({
  userId,
  planId,
  billingCycle,
  razorpayOrderId,
  amountInr,
  amountPaise,
  receipt,
}) {
  await createPaymentTransactionRecord({
    userId,
    planId,
    billingCycle,
    amountInr,
    amountPaise,
    currency: "INR",
    gateway: "razorpay",
    razorpayOrderId,
    signatureVerified: false,
    status: "created",
    receipt,
  });

  await saveSubscriptionState(userId, {
    pendingOrderId: razorpayOrderId,
    pendingPlanId: planId,
    pendingBillingCycle: billingCycle,
  });
}

export async function markPaymentFailed({
  userId,
  razorpayOrderId,
  razorpayPaymentId = null,
  reason = "Payment failed or cancelled by user",
}) {
  const existing = await findPaymentTransaction({ razorpayOrderId, razorpayPaymentId });
  if (existing && existing.status === "paid") {
    return existing;
  }

  let tx = null;
  if (existing) {
    tx = await updatePaymentTransactionRecord(
      { _id: existing._id },
      {
        status: "failed",
        razorpayPaymentId: razorpayPaymentId || existing.razorpayPaymentId,
        failureReason: reason,
      }
    );
  } else if (userId) {
    tx = await createPaymentTransactionRecord({
      userId,
      planId: "pro",
      billingCycle: "monthly",
      amountInr: 0,
      amountPaise: 0,
      currency: "INR",
      gateway: "razorpay",
      razorpayOrderId,
      razorpayPaymentId,
      signatureVerified: false,
      status: "failed",
      failureReason: reason,
    });
  }

  return tx;
}

export async function handleDowngradeOrFreeSwitch({
  userId,
  targetPlanId,
  billingCycle = "monthly",
  immediate = false,
}) {
  const cleanTarget = normalizePlanId(targetPlanId);
  const cleanCycle = normalizeBillingCycle(billingCycle) || "monthly";
  if (!cleanTarget) {
    const err = new Error("Invalid target plan selected.");
    err.statusCode = 400;
    throw err;
  }

  const current = await getOrProvisionSubscription(userId);
  const effectiveCurrent = resolveEffectivePlanId(current);

  if (comparePlanRank(cleanTarget, effectiveCurrent) > 0) {
    const err = new Error("Upgrades to paid plans require verified payment checkout.");
    err.statusCode = 402;
    err.code = "PAYMENT_REQUIRED_FOR_UPGRADE";
    throw err;
  }

  const now = new Date();
  if (effectiveCurrent === "free" && cleanTarget === "free") {
    return saveSubscriptionState(userId, {
      planId: "free",
      billingCycle: "monthly",
      status: "active",
      cancelAtPeriodEnd: false,
      scheduledPlanId: null,
      scheduledBillingCycle: null,
    });
  }

  // Active paid plan switching to Free or a lower paid tier
  if (immediate || !current.currentPeriodEnd || new Date(current.currentPeriodEnd) <= now) {
    if (cleanTarget === "free") {
      return saveSubscriptionState(userId, {
        planId: "free",
        billingCycle: "monthly",
        status: "active",
        currentPeriodStart: now,
        currentPeriodEnd: null,
        cancelAtPeriodEnd: false,
        cancelledAt: now,
        scheduledPlanId: null,
        scheduledBillingCycle: null,
      });
    }
  }

  // Schedule downgrade at period end so student keeps what they already paid for
  return saveSubscriptionState(userId, {
    cancelAtPeriodEnd: cleanTarget === "free",
    cancelledAt: cleanTarget === "free" ? now : current.cancelledAt,
    scheduledPlanId: cleanTarget,
    scheduledBillingCycle: cleanCycle,
  });
}

export async function cancelUserSubscription(userId, { immediate = false } = {}) {
  const current = await getOrProvisionSubscription(userId);
  const effectivePlan = resolveEffectivePlanId(current);
  if (effectivePlan === "free") {
    return {
      alreadyFree: true,
      subscription: current,
      message: "Your account is already on the Free plan.",
    };
  }

  const updated = await handleDowngradeOrFreeSwitch({
    userId,
    targetPlanId: "free",
    billingCycle: "monthly",
    immediate,
  });

  return {
    alreadyFree: false,
    subscription: updated,
    message: immediate
      ? "Subscription cancelled immediately. Your account has been moved to the Free plan."
      : "Cancellation scheduled. You retain paid access until the end of your current billing period.",
  };
}

export async function resumeUserSubscription(userId) {
  const current = await getOrProvisionSubscription(userId);
  const effectivePlan = resolveEffectivePlanId(current);
  if (effectivePlan === "free") {
    const err = new Error("No active paid subscription to resume. Please choose Pro or Premium.");
    err.statusCode = 400;
    err.code = "NO_ACTIVE_PAID_SUBSCRIPTION";
    throw err;
  }

  const updated = await saveSubscriptionState(userId, {
    status: "active",
    cancelAtPeriodEnd: false,
    cancelledAt: null,
    scheduledPlanId: null,
    scheduledBillingCycle: null,
  });

  return updated;
}
