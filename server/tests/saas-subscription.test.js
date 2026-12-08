import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import express from "express";
import dotenv from "dotenv";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..", "..");
dotenv.config({ path: path.join(ROOT_DIR, "server", ".env") });

import User from "../src/models/User.js";
import Subscription from "../src/models/Subscription.js";
import UsageRecord from "../src/models/UsageRecord.js";
import PaymentTransaction from "../src/models/PaymentTransaction.js";
import authRoutes from "../src/routes/auth.js";
import subscriptionRoutes from "../src/routes/subscriptions.js";
import { requireAuth } from "../src/middleware/auth.js";
import { requireEntitlement } from "../src/middleware/entitlements.js";
import {
  getAllPlansPublic,
  calculatePlanAmountInr,
  calculatePlanAmountPaise,
} from "../src/config/subscriptionPlans.js";
import {
  verifyCheckoutSignature,
  verifyWebhookSignature,
} from "../src/services/razorpayService.js";
import {
  checkFeatureEntitlement,
  recordFeatureUsage,
  activatePaidPlanFromVerifiedPayment,
  getOrProvisionSubscription,
} from "../src/services/subscriptionService.js";

test("LearnView SaaS Subscription, Razorpay Verification & Server Entitlements", async (t) => {
  assert.ok(process.env.MONGODB_URI, "MONGODB_URI must be set in server/.env");
  await mongoose.connect(process.env.MONGODB_URI);

  const testSuffix = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const email = `saas_test_${testSuffix}@learnview.test`;
  const password = "SaasTest@Password123";
  const passwordHash = await bcrypt.hash(password, 10);
  const createdUser = await User.create({
    name: "SaaS Verification Student",
    email,
    passwordHash,
    status: "active",
    role: "student",
  });

  // Temporary Razorpay secret used strictly inside isolated unit/API signature tests
  const prevKeyId = process.env.RAZORPAY_KEY_ID;
  const prevKeySecret = process.env.RAZORPAY_KEY_SECRET;
  const prevWebhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

  const app = express();
  app.use(
    express.json({
      limit: "5mb",
      verify: (req, _res, buf) => {
        req.rawBody = buf;
      },
    })
  );
  app.use("/api/auth", authRoutes);
  app.use("/api/subscriptions", subscriptionRoutes);

  // Test metered route exercising real requireEntitlement middleware
  app.post("/api/test-ai-notes", requireAuth, requireEntitlement("aiNotes"), async (req, res) => {
    await req.consumeEntitlement();
    res.json({ ok: true, planId: req.entitlement.planId });
  });

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  t.after(async () => {
    if (prevKeyId === undefined) delete process.env.RAZORPAY_KEY_ID;
    else process.env.RAZORPAY_KEY_ID = prevKeyId;
    if (prevKeySecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
    else process.env.RAZORPAY_KEY_SECRET = prevKeySecret;
    if (prevWebhookSecret === undefined) delete process.env.RAZORPAY_WEBHOOK_SECRET;
    else process.env.RAZORPAY_WEBHOOK_SECRET = prevWebhookSecret;

    await Promise.all([
      User.deleteOne({ _id: createdUser._id }),
      Subscription.deleteMany({ userId: createdUser._id }),
      UsageRecord.deleteMany({ userId: createdUser._id }),
      PaymentTransaction.deleteMany({ userId: createdUser._id }),
    ]);
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
  });

  // 1. Public plan catalog & INR calculation
  const publicPlansRes = await fetch(`${baseUrl}/api/subscriptions/plans`);
  assert.equal(publicPlansRes.status, 200);
  const publicPlansJson = await publicPlansRes.json();
  assert.equal(publicPlansJson.currency, "INR");
  assert.equal(publicPlansJson.currencySymbol, "₹");
  assert.deepEqual(
    getAllPlansPublic().map((p) => p.id),
    ["free", "pro", "premium"]
  );
  assert.equal(calculatePlanAmountInr("free", "monthly"), 0);
  assert.equal(calculatePlanAmountPaise("pro", "monthly"), calculatePlanAmountInr("pro", "monthly") * 100);

  // Authenticate test user via real auth route
  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(loginRes.status, 200);
  const loginJson = await loginRes.json();
  const token = loginJson.token;
  assert.ok(token);

  const authHeaders = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };

  // 2. User auto-provisioned to Free plan without altering User document
  const meRes = await fetch(`${baseUrl}/api/subscriptions/me`, { headers: authHeaders });
  assert.equal(meRes.status, 200);
  const meJson = await meRes.json();
  assert.equal(meJson.subscription.planId, "free");
  assert.equal(meJson.subscription.status, "active");
  assert.ok(meJson.usage.quotas.aiNotes.limit >= 1);

  const userAfter = await User.findById(createdUser._id).lean();
  assert.equal(userAfter.email, email);
  assert.equal(userAfter.name, "SaaS Verification Student");

  // 3. Unconfigured Razorpay gateway must block paid order creation cleanly (never fake activation)
  delete process.env.RAZORPAY_KEY_ID;
  delete process.env.RAZORPAY_KEY_SECRET;
  const unconfOrderRes = await fetch(`${baseUrl}/api/subscriptions/checkout/create-order`, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({ planId: "pro", billingCycle: "monthly" }),
  });
  assert.equal(unconfOrderRes.status, 503);
  const unconfJson = await unconfOrderRes.json();
  assert.equal(unconfJson.code, "PAYMENT_GATEWAY_NOT_CONFIGURED");

  // Unverified payment claim must be rejected and NOT elevate plan
  process.env.RAZORPAY_KEY_ID = "rzp_test_local_verify_only";
  process.env.RAZORPAY_KEY_SECRET = "test_secret_local_verify_only";
  process.env.RAZORPAY_WEBHOOK_SECRET = "test_webhook_secret_local";

  const forgedRes = await fetch(`${baseUrl}/api/subscriptions/checkout/verify`, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({
      razorpay_order_id: `order_forged_${testSuffix}`,
      razorpay_payment_id: `pay_forged_${testSuffix}`,
      razorpay_signature: "0".repeat(64),
      planId: "premium",
      billingCycle: "yearly",
    }),
  });
  assert.equal(forgedRes.status, 400);
  const forgedJson = await forgedRes.json();
  assert.equal(forgedJson.code, "INVALID_PAYMENT_SIGNATURE");

  const stillFreeCheck = await checkFeatureEntitlement(createdUser._id, "aiNotes");
  assert.equal(stillFreeCheck.planId, "free");

  // 4. Server-side entitlement limit + retry idempotency on Free plan
  const freeLimit = stillFreeCheck.limit;
  // Same idempotency key sent twice only increments once
  const idempKey = `idem_${testSuffix}`;
  for (let attempt = 0; attempt < 2; attempt++) {
    const r = await fetch(`${baseUrl}/api/test-ai-notes`, {
      method: "POST",
      headers: { ...authHeaders, "x-idempotency-key": idempKey },
    });
    assert.equal(r.status, 200);
  }
  const afterIdemp = await checkFeatureEntitlement(createdUser._id, "aiNotes");
  assert.equal(afterIdemp.used, 1, "Duplicate request with same idempotency key must not double-count");

  // Consume remaining Free quota
  for (let i = 1; i < freeLimit; i++) {
    const r = await fetch(`${baseUrl}/api/test-ai-notes`, {
      method: "POST",
      headers: authHeaders,
    });
    assert.equal(r.status, 200);
  }

  // Next request beyond Free quota must return HTTP 402 PLAN_LIMIT_REACHED
  const blockedRes = await fetch(`${baseUrl}/api/test-ai-notes`, {
    method: "POST",
    headers: authHeaders,
  });
  assert.equal(blockedRes.status, 402);
  const blockedJson = await blockedRes.json();
  assert.equal(blockedJson.code, "PLAN_LIMIT_REACHED");
  assert.equal(blockedJson.recommendedUpgradePlan, "pro");

  // 5. Verified Razorpay HMAC checkout activates Pro plan & idempotently handles replay
  const orderId = `order_valid_${testSuffix}`;
  const paymentId = `pay_valid_${testSuffix}`;
  const validSig = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
  assert.equal(verifyCheckoutSignature({ orderId, paymentId, signature: validSig }), true);

  const verifyOkRes = await fetch(`${baseUrl}/api/subscriptions/checkout/verify`, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({
      razorpay_order_id: orderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: validSig,
      planId: "pro",
      billingCycle: "yearly",
    }),
  });
  assert.equal(verifyOkRes.status, 200);
  const verifyOkJson = await verifyOkRes.json();
  assert.equal(verifyOkJson.subscription.planId, "pro");
  assert.equal(verifyOkJson.subscription.billingCycle, "yearly");
  assert.equal(verifyOkJson.subscription.status, "active");

  // Replaying same verified payment must be idempotent
  const replayRes = await fetch(`${baseUrl}/api/subscriptions/checkout/verify`, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({
      razorpay_order_id: orderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: validSig,
      planId: "pro",
      billingCycle: "yearly",
    }),
  });
  assert.equal(replayRes.status, 200);
  const replayJson = await replayRes.json();
  assert.equal(replayJson.alreadyProcessed, true);
  assert.equal(await PaymentTransaction.countDocuments({ razorpayPaymentId: paymentId }), 1);

  // Upgraded user can now immediately generate AI Notes again under Pro limits
  const unlockedRes = await fetch(`${baseUrl}/api/test-ai-notes`, {
    method: "POST",
    headers: authHeaders,
  });
  assert.equal(unlockedRes.status, 200);

  // 6. Webhook signature verification + Premium activation
  const hookOrderId = `order_hook_${testSuffix}`;
  const hookPayId = `pay_hook_${testSuffix}`;
  const hookBody = JSON.stringify({
    id: `evt_${testSuffix}`,
    event: "payment.captured",
    payload: {
      payment: {
        entity: {
          id: hookPayId,
          order_id: hookOrderId,
          amount: calculatePlanAmountPaise("premium", "monthly"),
          notes: {
            userId: String(createdUser._id),
            planId: "premium",
            billingCycle: "monthly",
          },
        },
      },
    },
  });
  const hookSig = crypto
    .createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET)
    .update(hookBody)
    .digest("hex");
  assert.equal(verifyWebhookSignature({ rawBody: hookBody, signature: hookSig }), true);

  const hookRes = await fetch(`${baseUrl}/api/subscriptions/webhook`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-razorpay-signature": hookSig,
    },
    body: hookBody,
  });
  assert.equal(hookRes.status, 200);

  const afterHookSub = await getOrProvisionSubscription(createdUser._id);
  assert.equal(afterHookSub.planId, "premium");

  // 7. Cancel at period end + Resume + Expiry handling
  const cancelRes = await fetch(`${baseUrl}/api/subscriptions/cancel`, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({ immediate: false }),
  });
  assert.equal(cancelRes.status, 200);
  const cancelJson = await cancelRes.json();
  assert.equal(cancelJson.subscription.cancelAtPeriodEnd, true);
  assert.equal(cancelJson.subscription.planId, "premium");

  const resumeRes = await fetch(`${baseUrl}/api/subscriptions/resume`, {
    method: "POST",
    headers: authHeaders,
  });
  assert.equal(resumeRes.status, 200);
  const resumeJson = await resumeRes.json();
  assert.equal(resumeJson.subscription.cancelAtPeriodEnd, false);

  // Simulate elapsed billing period expiry -> reverts smoothly to Free
  await Subscription.updateOne(
    { userId: createdUser._id },
    { $set: { currentPeriodEnd: new Date(Date.now() - 86400 * 1000) } }
  );
  const expiredSub = await getOrProvisionSubscription(createdUser._id);
  assert.equal(expiredSub.planId, "free");

  // Direct guard sanity check: unverified service activation throws
  await assert.rejects(
    () =>
      activatePaidPlanFromVerifiedPayment({
        userId: createdUser._id,
        planId: "pro",
        billingCycle: "monthly",
        razorpayOrderId: "o_bad",
        razorpayPaymentId: "p_bad",
        signatureVerified: false,
      }),
    /UNVERIFIED_PAYMENT|without verified Razorpay signature/i
  );

  // recordFeatureUsage sanity check on UsageRecord document
  await recordFeatureUsage(createdUser._id, "aiChat");
});
