import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import crypto from "crypto";
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

import authRoutes from "../src/routes/auth.js";
import subjectsRoutes from "../src/routes/subjects.js";
import studyRoutes from "../src/routes/study.js";
import notesRoutes from "../src/routes/notes.js";
import quizRoutes from "../src/routes/quiz.js";
import v1Router from "../src/routes/v1/index.js";

import User from "../src/models/User.js";
import Subject from "../src/models/Subject.js";
import StudySession from "../src/models/StudySession.js";
import Note from "../src/models/Note.js";
import QuizAttempt from "../src/models/QuizAttempt.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "..", ".env") });

const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/student_assistant_ai";

describe("AUTHENTICATION & AUTHORIZATION SUITE (TESTS 1-9)", () => {
  let server;
  let baseUrl;
  let isDbConnected = false;

  const ts = Date.now();
  const newUserEmail = `newuser_${ts}@studysense.test`;
  const newUserPass = "StrongPass#2026";
  const secondUserEmail = `seconduser_${ts}@studysense.test`;
  const secondUserPass = "SecondPass#2026";
  const legacyUserEmail = `legacyuser_${ts}@studysense.test`;
  const legacyUserPass = "LegacyPass#2026";

  const createdEmails = [newUserEmail, secondUserEmail, legacyUserEmail];
  const createdUserIds = [];

  before(async () => {
    try {
      if (mongoose.connection.readyState !== 1) {
        await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 4000 });
      }
      isDbConnected = mongoose.connection.readyState === 1;
    } catch {
      isDbConnected = false;
    }

    const app = express();
    app.use(cors());
    app.use(express.json());
    app.use("/api/auth", authRoutes);
    app.use("/api/subjects", subjectsRoutes);
    app.use("/api/study", studyRoutes);
    app.use("/api/notes", notesRoutes);
    app.use("/api/quiz", quizRoutes);
    app.use("/api/v1", v1Router);

    await new Promise((resolve) => {
      server = app.listen(0, "127.0.0.1", () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });

    // Seed an existing legacy SHA-256 user in DB for TEST 6 (Existing Users & safe hash migration)
    if (isDbConnected) {
      const legacyHash = crypto.createHash("sha256").update(legacyUserPass).digest("hex");
      const legacyUser = await User.create({
        name: "Existing Legacy User",
        email: legacyUserEmail,
        passwordHash: legacyHash,
        status: "active",
      });
      createdUserIds.push(legacyUser._id);
      await Subject.create({
        userId: legacyUser._id.toString(),
        name: "Existing Saved Course",
        color: "#243B80",
        weeklyTarget: 7,
      });
    }
  });

  after(async () => {
    if (isDbConnected) {
      const users = await User.find({ email: { $in: createdEmails } }).lean();
      const allIds = [...createdUserIds, ...users.map((u) => u._id), ...users.map((u) => String(u._id))];
      await Subject.deleteMany({ userId: { $in: allIds } });
      await StudySession.deleteMany({ userId: { $in: allIds } });
      await Note.deleteMany({ userId: { $in: allIds } });
      await QuizAttempt.deleteMany({ userId: { $in: allIds } });
      await User.deleteMany({ email: { $in: createdEmails } });
    }
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    if (isDbConnected) {
      await mongoose.disconnect();
    }
  });

  let newUserToken = null;
  let newUserCookie = null;
  let secondUserToken = null;

  test("TEST 1 – NEW USER REGISTRATION: Hashes password, saves active user, returns NO token/session", async () => {
    // Reject missing name / mismatched password first
    const badRes = await fetch(`${baseUrl}/api/auth/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "   ",
        email: newUserEmail,
        password: newUserPass,
        confirmPassword: newUserPass,
      }),
    });
    assert.strictEqual(badRes.status, 400);

    const mismatchRes = await fetch(`${baseUrl}/api/auth/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Priya Student",
        email: newUserEmail,
        password: newUserPass,
        confirmPassword: "DifferentPassword!",
      }),
    });
    assert.strictEqual(mismatchRes.status, 400);

    // Valid registration
    const res = await fetch(`${baseUrl}/api/auth/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Priya Student",
        email: newUserEmail,
        password: newUserPass,
        confirmPassword: newUserPass,
      }),
    });

    assert.strictEqual(res.status, 201);
    const data = await res.json();
    assert.strictEqual(data.ok, true);
    assert.strictEqual(data.requiresLogin, true);
    assert.strictEqual(data.message, "Registration successful! Please log in with your credentials.");
    assert.strictEqual(data.token, undefined, "Signup MUST NOT return a JWT token");
    assert.strictEqual(data.user.password, undefined, "Never expose password");
    assert.strictEqual(data.user.passwordHash, undefined, "Never expose passwordHash");
    assert.strictEqual(data.user.status, "active");

    const setCookie = res.headers.get("set-cookie") || "";
    assert.ok(!setCookie.includes("sa_session=eyJ"), "Signup MUST NOT set an active session cookie");

    // Verify DB record has bcrypt-hashed password
    if (isDbConnected) {
      const dbUser = await User.findOne({ email: newUserEmail }).lean();
      assert.ok(dbUser, "User record must exist in MongoDB");
      assert.strictEqual(dbUser.name, "Priya Student");
      assert.strictEqual(dbUser.status, "active");
      assert.ok(dbUser.createdAt, "Account creation date must be stored");
      assert.notStrictEqual(dbUser.passwordHash, newUserPass, "Password must NEVER be plain-text");
      assert.ok(/^\$2[aby]\$/.test(dbUser.passwordHash), "Password must be bcrypt-hashed");
    }
  });

  test("TEST 5 – DUPLICATE REGISTRATION: Prevents duplicate accounts with exact message", async () => {
    const res = await fetch(`${baseUrl}/api/auth/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Priya Duplicate",
        email: newUserEmail.toUpperCase(),
        password: newUserPass,
        confirmPassword: newUserPass,
      }),
    });

    assert.strictEqual(res.status, 409);
    const data = await res.json();
    assert.strictEqual(data.error, "An account with this email already exists. Please log in.");
  });

  test("TEST 4 – UNREGISTERED EMAIL: Rejects login and does NOT auto-create an account", async () => {
    const missingEmail = `nonexistent_${ts}@studysense.test`;
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: missingEmail,
        password: "AnyPassword123",
      }),
    });

    assert.strictEqual(res.status, 401);
    const data = await res.json();
    assert.strictEqual(data.error, "No account found with this email. Please sign up.");
    assert.strictEqual(data.token, undefined);

    if (isDbConnected) {
      const shouldNotExist = await User.findOne({ email: missingEmail }).lean();
      assert.strictEqual(shouldNotExist, null);
    }
  });

  test("TEST 3 – INCORRECT PASSWORD: Rejects wrong password and does NOT create session", async () => {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: newUserEmail,
        password: "WrongPassword#999",
      }),
    });

    assert.strictEqual(res.status, 401);
    const data = await res.json();
    assert.strictEqual(data.error, "Incorrect password. Please try again.");
    assert.strictEqual(data.token, undefined);
  });

  test("TEST 2 – NEW USER LOGIN: Authenticates registered user, issues token & HttpOnly cookie", async () => {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: newUserEmail,
        password: newUserPass,
      }),
    });

    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.ok(data.token, "Login must issue JWT token");
    assert.strictEqual(data.user.email, newUserEmail);
    assert.strictEqual(data.user.name, "Priya Student");
    assert.strictEqual(data.user.passwordHash, undefined);
    newUserToken = data.token;

    const setCookie = res.headers.get("set-cookie") || "";
    assert.ok(setCookie.includes("HttpOnly"), "Session cookie must be HttpOnly");
    newUserCookie = setCookie.split(";")[0];
  });

  test("TEST 6 – EXISTING USERS: Previously registered & legacy-hash users log in and keep data", async () => {
    if (!isDbConnected) return;

    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: legacyUserEmail,
        password: legacyUserPass,
      }),
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.ok(data.token);

    // Verify password hash was safely upgraded to bcrypt
    const upgradedUser = await User.findOne({ email: legacyUserEmail }).lean();
    assert.ok(/^\$2[aby]\$/.test(upgradedUser.passwordHash), "Legacy password hash must upgrade to bcrypt");

    // Verify existing subject data is preserved
    const subRes = await fetch(`${baseUrl}/api/subjects`, {
      headers: { Authorization: `Bearer ${data.token}` },
    });
    const subs = await subRes.json();
    assert.strictEqual(subs.length, 1);
    assert.strictEqual(subs[0].name, "Existing Saved Course");
  });

  test("TEST 7 & 8 – PROTECTED ROUTES, SESSION PERSISTENCE & LOGOUT", async () => {
    // Unauthenticated requests to protected APIs fail with 401
    for (const endpoint of ["/api/auth/me", "/api/notes", "/api/v1/analytics", "/api/v1/goals", "/api/v1/tasks"]) {
      const unauth = await fetch(`${baseUrl}${endpoint}`);
      assert.strictEqual(unauth.status, 401, `${endpoint} must reject unauthenticated requests`);
    }

    // Tampered token fails
    const tampered = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: "Bearer invalid.tampered.token" },
    });
    assert.strictEqual(tampered.status, 401);

    // Valid token persists identity across requests (page refresh simulation)
    const meWithToken = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${newUserToken}` },
    });
    assert.strictEqual(meWithToken.status, 200);
    const meData = await meWithToken.json();
    assert.strictEqual(meData.user.email, newUserEmail);

    // Valid HttpOnly cookie also authenticates
    const meWithCookie = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: newUserCookie },
    });
    assert.strictEqual(meWithCookie.status, 200);

    // Logout clears session cookie
    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, { method: "POST" });
    assert.strictEqual(logoutRes.status, 200);
    const clearedCookie = logoutRes.headers.get("set-cookie") || "";
    assert.ok(clearedCookie.includes("sa_session=;"), "Logout must clear sa_session cookie");
  });

  test("TEST 9 – MULTI-USER ISOLATION: Separate accounts have isolated subjects, sessions, notes, quizzes, analytics", async () => {
    // Register & log in second user
    const reg2 = await fetch(`${baseUrl}/api/auth/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Rohan Student",
        email: secondUserEmail,
        password: secondUserPass,
        confirmPassword: secondUserPass,
      }),
    });
    assert.strictEqual(reg2.status, 201);

    const login2 = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: secondUserEmail, password: secondUserPass }),
    });
    const login2Data = await login2.json();
    secondUserToken = login2Data.token;

    // User 1 creates private subject, study session, note, and quiz attempt
    const sub1Res = await fetch(`${baseUrl}/api/subjects`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${newUserToken}` },
      body: JSON.stringify({ name: "User1 Quantum Physics", color: "#243B80", weeklyTarget: 5 }),
    });
    assert.strictEqual(sub1Res.status, 201);
    const sub1 = await sub1Res.json();

    const sess1Res = await fetch(`${baseUrl}/api/study/save`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${newUserToken}` },
      body: JSON.stringify({ subject: "User1 Quantum Physics", duration: 1800 }),
    });
    assert.strictEqual(sess1Res.status, 201);

    const note1Res = await fetch(`${baseUrl}/api/notes`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${newUserToken}` },
      body: JSON.stringify({ topic: "User1 Secret Note", content: "Private content" }),
    });
    assert.strictEqual(note1Res.status, 201);
    const note1 = (await note1Res.json()).note;

    const quiz1Res = await fetch(`${baseUrl}/api/quiz/submit`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${newUserToken}` },
      body: JSON.stringify({
        subject: "User1 Quantum Physics",
        topic: "Wave Functions",
        durationSec: 60,
        answers: [{ question: "Q1", selectedIndex: 0, correctIndex: 0 }],
      }),
    });
    assert.strictEqual(quiz1Res.status, 200);

    // User 2 queries all endpoints — must see ZERO of User 1's data
    const subs2 = await (await fetch(`${baseUrl}/api/subjects`, { headers: { Authorization: `Bearer ${secondUserToken}` } })).json();
    const hist2 = await (await fetch(`${baseUrl}/api/study/history`, { headers: { Authorization: `Bearer ${secondUserToken}` } })).json();
    const notes2 = await (await fetch(`${baseUrl}/api/notes`, { headers: { Authorization: `Bearer ${secondUserToken}` } })).json();
    const quizzes2 = await (await fetch(`${baseUrl}/api/quiz/attempts`, { headers: { Authorization: `Bearer ${secondUserToken}` } })).json();
    const analytics2 = await (await fetch(`${baseUrl}/api/v1/analytics`, { headers: { Authorization: `Bearer ${secondUserToken}` } })).json();

    assert.strictEqual(subs2.length, 0);
    assert.strictEqual(hist2.length, 0);
    assert.strictEqual(notes2.notes.length, 0);
    assert.strictEqual(quizzes2.attempts.length, 0);
    assert.strictEqual(analytics2.accomplishments.weeklyRecordedSeconds, 0);

    // User 2 cannot fetch/delete User 1's note or subject by direct ID
    const stealNote = await fetch(`${baseUrl}/api/notes/${note1._id || note1.id}`, {
      headers: { Authorization: `Bearer ${secondUserToken}` },
    });
    assert.strictEqual(stealNote.status, 404);

    const deleteSub = await fetch(`${baseUrl}/api/subjects/${sub1._id || sub1.id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${secondUserToken}` },
    });
    assert.strictEqual(deleteSub.status, 404);
  });
});
