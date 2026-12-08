import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import User from "../models/User.js";
import { localStore } from "../lib/localStore.js";

function getAdminEmailsSet() {
  const raw = process.env.ADMIN_EMAILS || "";
  return new Set(
    raw
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean)
  );
}

export function isUserAdmin(user) {
  if (!user) return false;
  if (user.role === "admin") return true;
  const email = String(user.email || "").trim().toLowerCase();
  if (email && getAdminEmailsSet().has(email)) return true;
  return false;
}

export async function requireAdmin(req, res, next) {
  if (!req.userId) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  try {
    let user = null;
    if (mongoose.connection.readyState === 1) {
      user = await User.findById(req.userId).select({ email: 1, role: 1, status: 1 }).lean();
    } else {
      user = localStore.getUserById(req.userId);
    }
    if (!user) {
      return res.status(401).json({ error: "User account not found" });
    }
    if (!isUserAdmin(user)) {
      return res.status(403).json({
        error: "Administrator authorization is required to modify the shared knowledge base.",
      });
    }
    req.userRole = "admin";
    next();
  } catch (err) {
    return res.status(500).json({ error: "Failed to verify administrator privileges" });
  }
}

function extractCookieToken(req) {
  const cookieHeader = req.headers?.cookie;
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(";").map((c) => c.trim());
  for (const part of parts) {
    if (part.startsWith("sa_session=")) {
      return decodeURIComponent(part.slice("sa_session=".length));
    }
  }
  return null;
}

function extractToken(req) {
  const header = req.headers.authorization;
  if (header?.startsWith("Bearer ")) {
    return header.slice(7);
  }
  return extractCookieToken(req);
}

export function requireAuth(req, res, next) {
  const token = extractToken(req);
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
  const token = extractToken(req);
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
