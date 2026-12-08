import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import crypto from "crypto";
import nodemailer from "nodemailer";
import User from "../models/User.js";
import PasswordReset from "../models/PasswordReset.js";
import { requireAuth, isUserAdmin } from "../middleware/auth.js";
import { localStore } from "../lib/localStore.js";

const router = Router();

// In-memory login rate limiter (per IP + email) to protect against brute force
const LOGIN_ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILED_LOGIN_ATTEMPTS = 10;
const loginAttemptsMap = new Map();

function getLoginRateKey(req, email) {
  const ip = req.ip || req.headers["x-forwarded-for"] || "local";
  return `${ip}:${String(email || "").toLowerCase()}`;
}

function checkLoginRateLimit(key) {
  const entry = loginAttemptsMap.get(key);
  if (!entry) return false;
  if (Date.now() - entry.firstAttemptAt > LOGIN_ATTEMPT_WINDOW_MS) {
    loginAttemptsMap.delete(key);
    return false;
  }
  return entry.count >= MAX_FAILED_LOGIN_ATTEMPTS;
}

function recordFailedLoginAttempt(key) {
  const now = Date.now();
  const entry = loginAttemptsMap.get(key);
  if (!entry || now - entry.firstAttemptAt > LOGIN_ATTEMPT_WINDOW_MS) {
    loginAttemptsMap.set(key, { count: 1, firstAttemptAt: now });
  } else {
    entry.count += 1;
  }
}

function clearFailedLoginAttempts(key) {
  loginAttemptsMap.delete(key);
}

function setSessionCookie(res, token, rememberMe = true) {
  const maxAge = rememberMe ? 30 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
  res.cookie("sa_session", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge,
    path: "/",
  });
}

function clearSessionCookie(res) {
  res.clearCookie("sa_session", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });
}

function signToken(userId, rememberMe = true) {
  const secret = process.env.JWT_SECRET || "studysense_jwt_secret_dev_key_2026";
  // If rememberMe is true, 30 days, else 1 day
  const expiresIn = rememberMe ? "30d" : "1d";
  return jwt.sign({}, secret, { subject: String(userId), expiresIn });
}

function sha256Hex(input) {
  return crypto.createHash("sha256").update(input).digest("hex");
}

async function verifyPasswordWithMigration(user, plainPassword, saveFn) {
  const stored = String(user?.passwordHash || "");
  if (!stored) return false;

  // Standard bcrypt verification
  if (/^\$2[aby]\$/.test(stored)) {
    return bcrypt.compare(plainPassword, stored);
  }

  // Safe upgrade path for legacy SHA-256 hex hashes or ancient plaintext records
  let matched = false;
  if (/^[a-f0-9]{64}$/i.test(stored)) {
    matched = sha256Hex(plainPassword) === stored.toLowerCase();
  } else {
    matched = stored === plainPassword;
  }

  if (matched && saveFn) {
    const upgradedHash = await bcrypt.hash(plainPassword, 10);
    await saveFn(upgradedHash);
  }
  return matched;
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim());
}

async function sendResetEmail({ to, resetUrl }) {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.SMTP_FROM || user;
  if (!host || !user || !pass || !from) {
    return { sent: false, reason: "SMTP not configured", resetUrl };
  }
  const port = Number(process.env.SMTP_PORT || 587);
  const secure = String(process.env.SMTP_SECURE || "false").toLowerCase() === "true";
  const transporter = nodemailer.createTransport({ host, port, secure, auth: { user, pass } });
  await transporter.sendMail({
    from,
    to,
    subject: "Reset your LearnView password",
    text: `Hello,\n\nWe received a request to reset your LearnView password.\n\nPlease open this link to set a new password:\n${resetUrl}\n\nThis link is valid for 30 minutes. If you didn't request a password reset, you can safely ignore this email.\n\nBest regards,\nLearnView Team`,
  });
  return { sent: true };
}

const handleSignup = async (req, res) => {
  try {
    const { email, password, confirmPassword, name, semester, institution } = req.body || {};

    const cleanName = typeof name === "string" ? name.trim() : "";
    if (!cleanName) {
      return res.status(400).json({ error: "Full Name is required" });
    }

    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    const trimmedEmail = String(email).trim().toLowerCase();

    if (!isValidEmail(trimmedEmail)) {
      return res.status(400).json({ error: "Please enter a valid email address" });
    }

    if (String(password).length < 8) {
      return res.status(400).json({ error: "Password must be at least 8 characters long" });
    }

    if (confirmPassword !== undefined && String(password) !== String(confirmPassword)) {
      return res.status(400).json({ error: "Passwords do not match" });
    }

    const cleanSemester = typeof semester === "string" ? semester.trim() : "";
    const cleanInstitution = typeof institution === "string" ? institution.trim() : "";

    if (mongoose.connection.readyState === 1) {
      const existing = await User.findOne({ email: trimmedEmail });
      if (existing) {
        return res.status(409).json({
          error: "An account with this email already exists. Please log in.",
        });
      }
      const passwordHash = await bcrypt.hash(password, 10);
      const user = await User.create({
        email: trimmedEmail,
        passwordHash,
        name: cleanName,
        status: "active",
        semester: cleanSemester,
        institution: cleanInstitution,
      });

      // Ensure NO authenticated session or token is created during signup
      clearSessionCookie(res);
      return res.status(201).json({
        ok: true,
        requiresLogin: true,
        user: {
          id: user._id,
          email: user.email,
          name: user.name,
          status: user.status || "active",
          semester: user.semester || "",
          institution: user.institution || "",
          createdAt: user.createdAt,
        },
        message: "Registration successful! Please log in with your credentials.",
      });
    }

    // LocalStore offline fallback
    const existing = localStore.getUserByEmail(trimmedEmail);
    if (existing) {
      return res.status(409).json({
        error: "An account with this email already exists. Please log in.",
      });
    }
    const passwordHash = await bcrypt.hash(password, 10);
    const user = localStore.createUser({
      email: trimmedEmail,
      passwordHash,
      name: cleanName,
      semester: cleanSemester,
      institution: cleanInstitution,
    });

    clearSessionCookie(res);
    return res.status(201).json({
      ok: true,
      requiresLogin: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        status: user.status || "active",
        semester: user.semester || "",
        institution: user.institution || "",
        createdAt: user.createdAt,
      },
      message: "Registration successful! Please log in with your credentials.",
    });
  } catch (e) {
    console.error("Signup error:", e);
    res.status(500).json({ error: "Signup failed. Please try again later." });
  }
};

router.post("/signup", handleSignup);
router.post("/register", handleSignup);

router.post("/login", async (req, res) => {
  try {
    const { email, password, rememberMe = true } = req.body || {};
    if (!email || !String(email).trim() || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    const trimmedEmail = String(email).trim().toLowerCase();
    if (!isValidEmail(trimmedEmail)) {
      return res.status(400).json({ error: "Please enter a valid email address" });
    }

    const rateKey = getLoginRateKey(req, trimmedEmail);
    if (checkLoginRateLimit(rateKey)) {
      return res.status(429).json({
        error: "Too many failed login attempts. Please try again later.",
      });
    }

    if (mongoose.connection.readyState === 1) {
      const user = await User.findOne({ email: trimmedEmail });
      if (!user) {
        recordFailedLoginAttempt(rateKey);
        return res.status(401).json({
          error: "No account found with this email. Please sign up.",
        });
      }

      if (user.status && user.status !== "active") {
        return res.status(403).json({
          error: "This account is inactive or suspended.",
        });
      }

      const ok = await verifyPasswordWithMigration(user, password, async (newHash) => {
        user.passwordHash = newHash;
        await user.save();
      });

      if (!ok) {
        recordFailedLoginAttempt(rateKey);
        return res.status(401).json({
          error: "Incorrect password. Please try again.",
        });
      }

      clearFailedLoginAttempts(rateKey);
      const token = signToken(user._id.toString(), Boolean(rememberMe));
      setSessionCookie(res, token, Boolean(rememberMe));
      return res.json({
        token,
        user: {
          id: user._id,
          email: user.email,
          name: user.name,
          status: user.status || "active",
          role: isUserAdmin(user) ? "admin" : "student",
          semester: user.semester || "",
          institution: user.institution || "",
        },
        message: "Logged in successfully",
      });
    }

    // LocalStore offline fallback
    const user = localStore.getUserByEmail(trimmedEmail);
    if (!user) {
      recordFailedLoginAttempt(rateKey);
      return res.status(401).json({
        error: "No account found with this email. Please sign up.",
      });
    }

    if (user.status && user.status !== "active") {
      return res.status(403).json({
        error: "This account is inactive or suspended.",
      });
    }

    const ok = await verifyPasswordWithMigration(user, password, async (newHash) => {
      localStore.updateUserPassword(user.id, newHash);
    });

    if (!ok) {
      recordFailedLoginAttempt(rateKey);
      return res.status(401).json({
        error: "Incorrect password. Please try again.",
      });
    }

    clearFailedLoginAttempts(rateKey);
    const token = signToken(user.id, Boolean(rememberMe));
    setSessionCookie(res, token, Boolean(rememberMe));
    return res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        status: user.status || "active",
        role: isUserAdmin(user) ? "admin" : "student",
        semester: user.semester || "",
        institution: user.institution || "",
      },
      message: "Logged in successfully",
    });
  } catch (e) {
    console.error("Login error:", e);
    res.status(500).json({ error: "Login failed. Please try again." });
  }
});

router.post("/logout", (_req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true, message: "Logged out successfully" });
});

router.get("/me", requireAuth, async (req, res) => {
  try {
    if (mongoose.connection.readyState === 1) {
      const user = await User.findById(req.userId).select({ email: 1, name: 1, role: 1, semester: 1, institution: 1 });
      if (!user) return res.status(404).json({ error: "User not found" });
      return res.json({
        user: {
          id: user._id,
          email: user.email,
          name: user.name,
          role: isUserAdmin(user) ? "admin" : "student",
          semester: user.semester || "",
          institution: user.institution || "",
        },
      });
    }

    const user = localStore.getUserById(req.userId);
    if (!user) return res.status(404).json({ error: "User not found" });
    return res.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: isUserAdmin(user) ? "admin" : "student",
        semester: user.semester || "",
        institution: user.institution || "",
      },
    });
  } catch (e) {
    console.error("Auth check error:", e);
    res.status(500).json({ error: "Failed to load user profile" });
  }
});

router.put("/profile", requireAuth, async (req, res) => {
  try {
    const { name, semester, institution } = req.body || {};
    if (mongoose.connection.readyState === 1) {
      const user = await User.findById(req.userId);
      if (!user) return res.status(404).json({ error: "User not found" });

      if (typeof name === "string") user.name = name.trim();
      if (typeof semester === "string") user.semester = semester.trim();
      if (typeof institution === "string") user.institution = institution.trim();
      await user.save();

      return res.json({
        user: {
          id: user._id,
          email: user.email,
          name: user.name || "",
          role: isUserAdmin(user) ? "admin" : "student",
          semester: user.semester || "",
          institution: user.institution || "",
        },
        message: "Profile updated successfully",
      });
    }

    const user = localStore.updateUser(req.userId, { name, semester, institution });
    if (!user) return res.status(404).json({ error: "User not found" });
    return res.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name || "",
        role: isUserAdmin(user) ? "admin" : "student",
        semester: user.semester || "",
        institution: user.institution || "",
      },
      message: "Profile updated successfully",
    });
  } catch (e) {
    console.error("Profile update error:", e);
    res.status(500).json({ error: "Failed to update profile" });
  }
});

router.post("/forgot", async (req, res) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ error: "Database not connected" });
  }
  try {
    const { email } = req.body || {};
    if (!email) return res.status(400).json({ error: "Email is required" });
    const trimmedEmail = String(email).toLowerCase().trim();
    const user = await User.findOne({ email: trimmedEmail });

    // For security, if user not found, don't reveal existence
    if (!user) {
      return res.json({
        ok: true,
        message: "If an account exists with this email, a reset link will be sent.",
      });
    }

    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = sha256Hex(rawToken);
    const expiresAt = new Date(Date.now() + 1000 * 60 * 30); // 30 minutes
    await PasswordReset.create({ userId: user._id, tokenHash, expiresAt });

    const appUrl = process.env.APP_URL || "http://localhost:5173";
    const resetUrl = `${appUrl}/reset-password?token=${rawToken}&email=${encodeURIComponent(
      user.email
    )}`;
    const mail = await sendResetEmail({ to: user.email, resetUrl });

    // In development or when SMTP is not configured, return resetUrl so the user can easily test
    res.json({
      ok: true,
      message: "Password reset link generated successfully",
      ...(mail.sent ? {} : { resetUrl }),
    });
  } catch (e) {
    console.error("Forgot password error:", e);
    res.status(500).json({ error: "Failed to initiate password reset" });
  }
});

router.post("/reset", async (req, res) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ error: "Database not connected" });
  }
  try {
    const { token, email, password, confirmPassword } = req.body || {};
    if (!token || !email || !password) {
      return res.status(400).json({ error: "Token, email, and new password are required" });
    }
    if (confirmPassword && String(password) !== String(confirmPassword)) {
      return res.status(400).json({ error: "Passwords do not match" });
    }
    if (String(password).length < 8) {
      return res.status(400).json({ error: "Password must be at least 8 characters long" });
    }

    const trimmedEmail = String(email).toLowerCase().trim();
    const user = await User.findOne({ email: trimmedEmail });
    if (!user) {
      return res.status(400).json({ error: "Invalid or expired password reset request" });
    }

    const tokenHash = sha256Hex(String(token));
    const reset = await PasswordReset.findOne({ userId: user._id, tokenHash });
    if (!reset) {
      return res.status(400).json({ error: "Invalid or expired reset token" });
    }
    if (reset.usedAt) {
      return res.status(400).json({ error: "This reset link has already been used" });
    }
    if (reset.expiresAt.getTime() < Date.now()) {
      return res.status(400).json({ error: "This reset link has expired. Please request a new one." });
    }

    user.passwordHash = await bcrypt.hash(String(password), 10);
    await user.save();
    reset.usedAt = new Date();
    await reset.save();

    const jwtToken = signToken(user._id.toString(), true);
    res.json({
      ok: true,
      token: jwtToken,
      user: { id: user._id, email: user.email, name: user.name },
      message: "Password reset successful! You are now logged in.",
    });
  } catch (e) {
    console.error("Reset password error:", e);
    res.status(500).json({ error: "Failed to reset password" });
  }
});

export default router;
