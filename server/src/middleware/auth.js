import jwt from "jsonwebtoken";

export function requireAuth(req, res, next) {
  const header = req.headers.authorization;
  const token = header?.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  const secret = process.env.JWT_SECRET || "studysense_jwt_secret_dev_key_2026";
  try {
    const payload = jwt.verify(token, secret);
    req.userId = payload.sub || payload.userId || payload.id;
    next();
  } catch {
    return res.status(401).json({ error: "Invalid token" });
  }
}

export function optionalAuth(req, res, next) {
  const header = req.headers.authorization;
  const token = header?.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return next();
  const secret = process.env.JWT_SECRET || "studysense_jwt_secret_dev_key_2026";
  try {
    const payload = jwt.verify(token, secret);
    req.userId = payload.sub || payload.userId || payload.id;
  } catch {
    // Ignore token errors in optional auth
  }
  next();
}
