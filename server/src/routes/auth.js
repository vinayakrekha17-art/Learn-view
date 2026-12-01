import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import crypto from "crypto";
import nodemailer from "nodemailer";
import User from "../models/User.js";
import PasswordReset from "../models/PasswordReset.js";
import { requireAuth } from "../middleware/auth.js";
import { localStore } from "../lib/localStore.js";

const router = Router();

function signToken(userId, rememberMe = true) {
  const secret = process.env.JWT_SECRET || "studysense_jwt_secret_dev_key_2026";
  // If rememberMe is true, 30 days, else 1 day
  const expiresIn = rememberMe ? "30d" : "1d";
  return jwt.sign({}, secret, { subject: String(userId), expiresIn });
}

function sha256Hex(input) {
  return crypto.createHash("sha256").update(input).digest("hex");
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
    subject: "Reset your StudySense AI password",
    text: `Hello,\n\nWe received a request to reset your StudySense AI password.\n\nPlease open this link to set a new password:\n${resetUrl}\n\nThis link is valid for 30 minutes. If you didn't request a password reset, you can safely ignore this email.\n\nBest regards,\nStudySense AI Team`,
  });
  return { sent: true };
}

const handleSignup = async (req, res) => {
  try {
    const { email, password, confirmPassword, name, semester, institution } = req.body || {};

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

    if (confirmPassword && String(password) !== String(confirmPassword)) {
      return res.status(400).json({ error: "Passwords do not match" });
    }

    const cleanName = typeof name === "string" ? name.trim() : "";
    const cleanSemester = typeof semester === "string" ? semester.trim() : "";
    const cleanInstitution = typeof institution === "string" ? institution.trim() : "";

    if (mongoose.connection.readyState === 1) {
      const existing = await User.findOne({ email: trimmedEmail });
      if (existing) {
        return res.status(409).json({ error: "An account with this email already exists" });
      }
      const passwordHash = await bcrypt.hash(password, 10);
      const user = await User.create({
        email: trimmedEmail,
        passwordHash,
        name: cleanName,
        semester: cleanSemester,
        institution: cleanInstitution,
      });
      const token = signToken(user._id.toString(), true);
      return res.status(201).json({
        token,
        user: {
          id: user._id,
          email: user.email,
          name: user.name,
          semester: user.semester || "",
          institution: user.institution || "",
        },
        message: "Account created successfully",
      });
    }

    // LocalStore offline fallback
    const existing = localStore.getUserByEmail(trimmedEmail);
    if (existing) {
      return res.status(409).json({ error: "An account with this email already exists" });
    }
    const passwordHash = await bcrypt.hash(password, 10);
    const user = localStore.createUser({
      email: trimmedEmail,
      passwordHash,
      name: cleanName,
      semester: cleanSemester,
      institution: cleanInstitution,
    });
    const token = signToken(user.id, true);
    return res.status(201).json({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        semester: user.semester || "",
        institution: user.institution || "",
      },
      message: "Account created successfully",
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
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    const trimmedEmail = String(email).trim().toLowerCase();

    if (mongoose.connection.readyState === 1) {
      const user = await User.findOne({ email: trimmedEmail });
      if (!user) {
        return res.status(401).json({ error: "Invalid email or password" });
      }
      const ok = await bcrypt.compare(password, user.passwordHash);
      if (!ok) {
        return res.status(401).json({ error: "Invalid email or password" });
      }
      const token = signToken(user._id.toString(), Boolean(rememberMe));
      return res.json({
        token,
        user: {
          id: user._id,
          email: user.email,
          name: user.name,
          semester: user.semester || "",
          institution: user.institution || "",
        },
        message: "Logged in successfully",
      });
    }

    // LocalStore offline fallback
    const user = localStore.getUserByEmail(trimmedEmail);
    if (!user) {
      return res.status(401).json({ error: "Invalid email or password" });
    }
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      return res.status(401).json({ error: "Invalid email or password" });
    }
    const token = signToken(user.id, Boolean(rememberMe));
    return res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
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

router.get("/me", requireAuth, async (req, res) => {
  try {
    if (mongoose.connection.readyState === 1) {
      const user = await User.findById(req.userId).select({ email: 1, name: 1, semester: 1, institution: 1 });
      if (!user) return res.status(404).json({ error: "User not found" });
      return res.json({
        user: {
          id: user._id,
          email: user.email,
          name: user.name,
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
