import {
  checkFeatureEntitlement,
  recordFeatureUsage,
} from "../services/subscriptionService.js";

/**
 * Derive an optional per-request idempotency key so network retries
 * don't double-count quota against the student.
 */
export function extractIdempotencyKey(req) {
  const headerKey =
    req.headers["x-idempotency-key"] ||
    req.headers["idempotency-key"] ||
    req.body?.idempotencyKey;
  return headerKey ? String(headerKey).trim() : null;
}

/**
 * Middleware: verifies the authenticated user's plan allows `featureKey`
 * before executing an AI or upload handler.
 * Attaches `req.entitlement` and `req.consumeEntitlement()` so routes
 * consume quota only after input validation and successful processing.
 */
export function requireEntitlement(featureKey, { autoConsume = false } = {}) {
  return async (req, res, next) => {
    try {
      const userId = req.userId;
      if (!userId) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const check = await checkFeatureEntitlement(userId, featureKey);
      if (!check.allowed) {
        return res.status(402).json({
          error: `Monthly ${check.featureLabel || featureKey} limit reached (${check.used}/${check.limit}) on your ${check.planName} plan.`,
          detail: `Monthly ${check.featureLabel || featureKey} limit reached (${check.used}/${check.limit}) on your ${check.planName} plan. Upgrade to continue.`,
          code: "PLAN_LIMIT_REACHED",
          featureKey: check.featureKey,
          planId: check.planId,
          planName: check.planName,
          used: check.used,
          limit: check.limit,
          remaining: check.remaining,
          resetAt: check.resetAt,
          recommendedUpgradePlan: check.recommendedUpgradePlan,
          upgradeUrl: "/billing",
        });
      }

      const idempotencyKey = extractIdempotencyKey(req);
      let consumed = false;

      req.entitlement = check;
      req.consumeEntitlement = async () => {
        if (consumed) return null;
        consumed = true;
        return recordFeatureUsage(userId, featureKey, { idempotencyKey });
      };

      if (autoConsume) {
        await req.consumeEntitlement();
      }

      return next();
    } catch (err) {
      console.error("Entitlement check error:", err);
      return res.status(500).json({ error: "Unable to verify subscription entitlement" });
    }
  };
}
