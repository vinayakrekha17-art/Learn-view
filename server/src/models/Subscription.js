import mongoose from "mongoose";

const subscriptionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },
    planId: {
      type: String,
      enum: ["free", "pro", "premium"],
      default: "free",
      required: true,
    },
    billingCycle: {
      type: String,
      enum: ["monthly", "yearly"],
      default: "monthly",
      required: true,
    },
    status: {
      type: String,
      enum: ["active", "cancelled", "expired", "past_due", "pending_payment"],
      default: "active",
      required: true,
    },
    currentPeriodStart: { type: Date, default: Date.now },
    currentPeriodEnd: { type: Date, default: null },
    cancelAtPeriodEnd: { type: Boolean, default: false },
    cancelledAt: { type: Date, default: null },
    scheduledPlanId: {
      type: String,
      enum: ["free", "pro", "premium", null],
      default: null,
    },
    scheduledBillingCycle: {
      type: String,
      enum: ["monthly", "yearly", null],
      default: null,
    },
    gateway: {
      type: String,
      enum: ["none", "razorpay"],
      default: "none",
    },
    lastOrderId: { type: String, default: null },
    lastPaymentId: { type: String, default: null },
    pendingOrderId: { type: String, default: null },
    pendingPlanId: { type: String, default: null },
    pendingBillingCycle: { type: String, default: null },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

export default mongoose.models.Subscription ||
  mongoose.model("Subscription", subscriptionSchema);
