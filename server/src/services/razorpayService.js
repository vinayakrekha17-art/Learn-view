import crypto from "crypto";

function getCredentials() {
  return {
    keyId: (process.env.RAZORPAY_KEY_ID || "").trim(),
    keySecret: (process.env.RAZORPAY_KEY_SECRET || "").trim(),
    webhookSecret: (process.env.RAZORPAY_WEBHOOK_SECRET || "").trim(),
  };
}

export function isRazorpayConfigured() {
  const { keyId, keySecret } = getCredentials();
  return Boolean(keyId && keySecret);
}

export function getPublicGatewayStatus() {
  const { keyId, keySecret, webhookSecret } = getCredentials();
  const configured = Boolean(keyId && keySecret);
  let mode = "unconfigured";
  if (configured) {
    mode = keyId.startsWith("rzp_live_") ? "live" : "test";
  }
  return {
    provider: "razorpay",
    configured,
    webhookConfigured: Boolean(webhookSecret),
    mode,
    currency: "INR",
    message: configured
      ? "Razorpay payment gateway is active."
      : "Payment gateway credentials (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are not configured yet. Paid upgrades are disabled until configured.",
  };
}

export function getPublicKeyId() {
  const { keyId } = getCredentials();
  return keyId || null;
}

export async function createRazorpayOrder({ amountPaise, currency = "INR", receipt, notes = {} }) {
  const { keyId, keySecret } = getCredentials();
  if (!keyId || !keySecret) {
    const err = new Error(
      "Razorpay gateway is not configured on the server. Paid plan checkout is disabled until RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are set."
    );
    err.statusCode = 503;
    err.code = "PAYMENT_GATEWAY_NOT_CONFIGURED";
    throw err;
  }

  if (!Number.isInteger(amountPaise) || amountPaise <= 0) {
    const err = new Error("Order amount must be a positive integer in paise.");
    err.statusCode = 400;
    err.code = "INVALID_ORDER_AMOUNT";
    throw err;
  }

  const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
  const response = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: `Basic ${authHeader}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency,
      receipt: String(receipt || `lv_${Date.now()}`).slice(0, 40),
      notes,
    }),
    signal: AbortSignal.timeout(15000),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data?.id) {
    const err = new Error(
      data?.error?.description || "Unable to create Razorpay order. Please verify payment gateway configuration."
    );
    err.statusCode = 502;
    err.code = "RAZORPAY_ORDER_FAILED";
    err.details = data?.error || null;
    throw err;
  }

  return data;
}

export function verifyCheckoutSignature({ orderId, paymentId, signature, secretOverride = null }) {
  const { keySecret } = getCredentials();
  const secret = (secretOverride || keySecret || "").trim();
  if (!secret || !orderId || !paymentId || !signature) return false;

  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");

  const expectedBuf = Buffer.from(expected, "utf8");
  const providedBuf = Buffer.from(String(signature).trim(), "utf8");
  if (expectedBuf.length !== providedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

export function verifyWebhookSignature({ rawBody, signature, secretOverride = null }) {
  const { webhookSecret } = getCredentials();
  const secret = (secretOverride || webhookSecret || "").trim();
  if (!secret || !signature || rawBody === undefined || rawBody === null) return false;

  const payload = Buffer.isBuffer(rawBody) ? rawBody : String(rawBody);
  const expected = crypto.createHmac("sha256", secret).update(payload).digest("hex");
  const expectedBuf = Buffer.from(expected, "utf8");
  const providedBuf = Buffer.from(String(signature).trim(), "utf8");
  if (expectedBuf.length !== providedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}
