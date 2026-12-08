import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

import authRoutes from "../src/routes/auth.js";
import subjectsRoutes from "../src/routes/subjects.js";
import studyRoutes from "../src/routes/study.js";
import v1Router from "../src/routes/v1/index.js";
import quizRoutes from "../src/routes/quiz.js";

import User from "../src/models/User.js";
import Subject from "../src/models/Subject.js";
import StudySession from "../src/models/StudySession.js";
import QuizAttempt from "../src/models/QuizAttempt.js";
import StudyGoal from "../src/models/StudyGoal.js";

import {
  computeAnalytics,
  calculateStreaks,
  toDateString,
} from "../../client/src/analytics/analyticsEngine.js";
import { generateInterpretations } from "../../client/src/interpretation/interpretationLayer.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "..", ".env") });

const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/student-assistant-ai";

describe("TARGETED 3 FIXES VERIFICATION: SUBJECTS, PROFILE, ANALYTICS & MULTI-USER ISOLATION", () => {
  let server;
  let baseUrl;
  let userA = { id: null, token: null, email: `usera_${Date.now()}@test.edu` };
  let userB = { id: null, token: null, email: `userb_${Date.now()}@test.edu` };
  let isDbConnected = false;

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
    app.use("/api/quiz", quizRoutes);
    app.use("/api/v1", v1Router);

    await new Promise((resolve) => {
      server = app.listen(0, "127.0.0.1", () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });

    // Signup User A and User B (signup no longer auto-logs in), then log in
    const resA = await fetch(`${baseUrl}/api/auth/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Alice Verified",
        email: userA.email,
        password: "Password123!",
        confirmPassword: "Password123!",
      }),
    });
    const dataA = await resA.json();
    assert.strictEqual(resA.status, 201);
    assert.strictEqual(dataA.token, undefined);

    const loginResA = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: userA.email, password: "Password123!" }),
    });
    const loginDataA = await loginResA.json();
    assert.strictEqual(loginResA.status, 200);
    userA.token = loginDataA.token;
    userA.id = loginDataA.user.id;

    const resB = await fetch(`${baseUrl}/api/auth/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Bob Verified",
        email: userB.email,
        password: "Password123!",
        confirmPassword: "Password123!",
      }),
    });
    const dataB = await resB.json();
    assert.strictEqual(resB.status, 201);
    assert.strictEqual(dataB.token, undefined);

    const loginResB = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: userB.email, password: "Password123!" }),
    });
    const loginDataB = await loginResB.json();
    assert.strictEqual(loginResB.status, 200);
    userB.token = loginDataB.token;
    userB.id = loginDataB.user.id;
  });

  after(async () => {
    if (isDbConnected) {
      const ids = [userA.id, userB.id].filter(Boolean);
      const objIds = ids.filter((id) => mongoose.Types.ObjectId.isValid(id)).map((id) => new mongoose.Types.ObjectId(id));
      const allIds = [...ids, ...objIds];
      await Subject.deleteMany({ userId: { $in: allIds } });
      await StudySession.deleteMany({ userId: { $in: allIds } });
      await QuizAttempt.deleteMany({ userId: { $in: allIds } });
      await StudyGoal.deleteMany({ userId: { $in: allIds } });
      await User.deleteMany({ email: { $in: [userA.email, userB.email] } });
    }
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    if (isDbConnected) {
      await mongoose.disconnect();
    }
  });

  test("1. MY SUBJECTS: Empty state, Add, Refresh Persistence, Duplicate Prevention, Edit, Delete, Multi-user Isolation", async () => {
    // Empty state for User A
    const emptyRes = await fetch(`${baseUrl}/api/subjects`, {
      headers: { Authorization: `Bearer ${userA.token}` },
    });
    assert.strictEqual(emptyRes.status, 200);
    const emptyList = await emptyRes.json();
    assert.deepStrictEqual(emptyList, []);

    // Add subject for User A
    const addRes = await fetch(`${baseUrl}/api/subjects`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${userA.token}`,
      },
      body: JSON.stringify({
        name: "Algorithms",
        color: "#243b80",
        weeklyTarget: 8,
      }),
    });
    assert.strictEqual(addRes.status, 201);
    const created = await addRes.json();
    assert.strictEqual(created.name, "Algorithms");
    assert.strictEqual(created.color, "#243b80");
    assert.strictEqual(created.weeklyTarget, 8);

    // Refresh / re-fetch persistence
    const listRes = await fetch(`${baseUrl}/api/subjects`, {
      headers: { Authorization: `Bearer ${userA.token}` },
    });
    const listAfterAdd = await listRes.json();
    assert.strictEqual(listAfterAdd.length, 1);
    assert.strictEqual(listAfterAdd[0].name, "Algorithms");
    assert.strictEqual(listAfterAdd[0].weeklyTarget, 8);

    // Duplicate prevention (case-insensitive) for User A
    const dupRes = await fetch(`${baseUrl}/api/subjects`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${userA.token}`,
      },
      body: JSON.stringify({
        name: "algorithms",
        color: "#ff0000",
        weeklyTarget: 4,
      }),
    });
    assert.strictEqual(dupRes.status, 400);

    // Multi-user isolation: User B does NOT see User A's subject
    const userBListRes = await fetch(`${baseUrl}/api/subjects`, {
      headers: { Authorization: `Bearer ${userB.token}` },
    });
    const userBList = await userBListRes.json();
    assert.deepStrictEqual(userBList, []);

    // Multi-user isolation: User B CANNOT edit or delete User A's subject
    const subId = created._id || created.id;
    const forbiddenEdit = await fetch(`${baseUrl}/api/subjects/${subId}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${userB.token}`,
      },
      body: JSON.stringify({ name: "Hacked" }),
    });
    assert.strictEqual(forbiddenEdit.status, 404);

    const forbiddenDelete = await fetch(`${baseUrl}/api/subjects/${subId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${userB.token}` },
    });
    assert.strictEqual(forbiddenDelete.status, 404);

    // Multi-user isolation: User B CAN create their own subject named "Algorithms"
    const userBAdd = await fetch(`${baseUrl}/api/subjects`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${userB.token}`,
      },
      body: JSON.stringify({ name: "Algorithms", color: "#10b981", weeklyTarget: 6 }),
    });
    assert.strictEqual(userBAdd.status, 201);

    // Edit User A's subject
    const editRes = await fetch(`${baseUrl}/api/subjects/${subId}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${userA.token}`,
      },
      body: JSON.stringify({
        name: "Design & Analysis of Algorithms",
        color: "#6366f1",
        weeklyTarget: 10,
      }),
    });
    assert.strictEqual(editRes.status, 200);
    const updated = await editRes.json();
    assert.strictEqual(updated.name, "Design & Analysis of Algorithms");
    assert.strictEqual(updated.weeklyTarget, 10);

    // Delete User A's subject
    const delRes = await fetch(`${baseUrl}/api/subjects/${subId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${userA.token}` },
    });
    assert.strictEqual(delRes.status, 200);

    const afterDelRes = await fetch(`${baseUrl}/api/subjects`, {
      headers: { Authorization: `Bearer ${userA.token}` },
    });
    assert.deepStrictEqual(await afterDelRes.json(), []);
  });

  test("2. STUDENT PROFILE: Genuine account data, Not provided fallback, Profile update & persistence", async () => {
    // Initial profile has genuine name/email and empty semester/institution (no hardcoded data)
    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${userA.token}` },
    });
    assert.strictEqual(meRes.status, 200);
    const meData = await meRes.json();
    assert.strictEqual(meData.user.name, "Alice Verified");
    assert.strictEqual(meData.user.email, userA.email);
    assert.strictEqual(meData.user.semester, "");
    assert.strictEqual(meData.user.institution, "");

    // Update profile
    const updateRes = await fetch(`${baseUrl}/api/auth/profile`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${userA.token}`,
      },
      body: JSON.stringify({
        name: "Alice M. Verified",
        semester: "Semester 4 B.E. CSE",
        institution: "Bengaluru Institute of Tech",
      }),
    });
    assert.strictEqual(updateRes.status, 200);
    const updatedData = await updateRes.json();
    assert.strictEqual(updatedData.user.name, "Alice M. Verified");
    assert.strictEqual(updatedData.user.email, userA.email); // Email preserved
    assert.strictEqual(updatedData.user.semester, "Semester 4 B.E. CSE");
    assert.strictEqual(updatedData.user.institution, "Bengaluru Institute of Tech");

    // Verify persistence via fresh /me lookup
    const refreshRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${userA.token}` },
    });
    const refreshData = await refreshRes.json();
    assert.strictEqual(refreshData.user.name, "Alice M. Verified");
    assert.strictEqual(refreshData.user.semester, "Semester 4 B.E. CSE");
    assert.strictEqual(refreshData.user.institution, "Bengaluru Institute of Tech");
  });

  test("3. ANALYTICS ENGINE: Genuine calculations, zero-state, streaks, WoW validity, case-insensitive subject matching & interpretations", () => {
    // A. Empty state: zero sessions, zero subjects
    const emptyAnalytics = computeAnalytics([], [], [], { weeklyGoalHours: 0 });
    assert.strictEqual(emptyAnalytics.weekly.totalSeconds, 0);
    assert.strictEqual(emptyAnalytics.weekly.totalHours, "0.0");
    assert.strictEqual(emptyAnalytics.weekly.activeDaysThisWeek, 0);
    assert.strictEqual(emptyAnalytics.weekly.weekPercentChange, null); // Mathematically undefined when prevWeek == 0
    assert.strictEqual(emptyAnalytics.today.currentStreak, 0);
    assert.strictEqual(emptyAnalytics.today.bestStreak, 0);
    assert.strictEqual(emptyAnalytics.weekly.dailyDistribution.length, 7);
    assert.ok(emptyAnalytics.weekly.dailyDistribution.every((d) => d.seconds === 0 && d.hours === 0));

    // Interpretations must not crash when empty
    const emptyInterps = generateInterpretations(emptyAnalytics);
    assert.ok(Array.isArray(emptyInterps));

    // B. Real sessions across today & yesterday (same-day multiple sessions = 1 unique study day!)
    const now = new Date();
    const todayStr = toDateString(now);
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = toDateString(yesterday);

    const registeredSubjects = [
      { id: "s1", name: "Computer Networks", weeklyTarget: 6, color: "#243b80" },
      { id: "s2", name: "Database Systems", weeklyTarget: 4, color: "#10b981" },
    ];

    const sessions = [
      { id: "ses1", subjectName: "computer networks", duration: 3600, status: "completed", date: todayStr },
      { id: "ses1", subjectName: "computer networks", duration: 3600, status: "completed", date: todayStr }, // Duplicate ID ignored!
      { id: "ses2", subjectName: "Computer Networks", duration: 1800, status: "completed", date: todayStr },
      { id: "ses3", subjectName: "Computer Networks", duration: 7200, status: "abandoned", date: todayStr }, // Abandoned ignored!
      { id: "ses4", subjectName: "Computer Networks", duration: 0, status: "completed", date: "2026-01-01" }, // 0-sec ignored!
      { id: "ses5", subjectName: "Database Systems", duration: 3600, status: "completed", date: yesterdayStr },
    ];

    // If today is Monday, yesterday is Sunday of prev week -> handles both current & prev week cleanly
    const streakInfo = calculateStreaks(sessions);
    assert.strictEqual(streakInfo.uniqueDatesCount, 2);
    assert.strictEqual(streakInfo.currentStreak, 2);
    assert.strictEqual(streakInfo.bestStreak, 2);

    const analytics = computeAnalytics(sessions, registeredSubjects, [], {});
    assert.strictEqual(analytics.today.totalSeconds, 5400); // 1.5h today (no double-count, no abandoned)
    assert.strictEqual(analytics.weekly.goalHours, 10); // 6 + 4
    // Case-insensitive match must NOT create a duplicate "computer networks" row
    assert.strictEqual(analytics.subjects.length, 2);
    const cn = analytics.subjects.find((s) => s.name === "Computer Networks");
    assert.ok(cn);
    assert.strictEqual(cn.totalSeconds, 5400);
    assert.strictEqual(cn.studiedHours, 1.5);
    assert.strictEqual(cn.targetCompletionPct, 25); // 1.5 / 6 = 25%
    assert.strictEqual(cn.remainingHours, 4.5);

    const interps = generateInterpretations(analytics);
    assert.ok(interps.length > 0);
  });

  test("4. SERVER ANALYTICS & STUDY HISTORY: Multi-user isolation and abandoned session filtering", async () => {
    // Save completed session for User A
    const saveA = await fetch(`${baseUrl}/api/study/save`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${userA.token}`,
      },
      body: JSON.stringify({
        subject: "Physics",
        duration: 2400, // 40 min
        date: new Date().toISOString(),
      }),
    });
    assert.strictEqual(saveA.status, 201);

    // Start & abandon a session for User A (via start twice)
    await fetch(`${baseUrl}/api/v1/sessions/start`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${userA.token}` },
      body: JSON.stringify({ subject: "Physics", topic: "Optics" }),
    });
    await fetch(`${baseUrl}/api/v1/sessions/start`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${userA.token}` },
      body: JSON.stringify({ subject: "Physics", topic: "Waves" }),
    });

    // User A history only shows completed session (2400s), not active/abandoned
    const histA = await fetch(`${baseUrl}/api/study/history`, {
      headers: { Authorization: `Bearer ${userA.token}` },
    });
    const histAData = await histA.json();
    assert.strictEqual(histAData.length, 1);
    assert.strictEqual(histAData[0].duration, 2400);

    // User B history must be completely empty
    const histB = await fetch(`${baseUrl}/api/study/history`, {
      headers: { Authorization: `Bearer ${userB.token}` },
    });
    const histBData = await histB.json();
    assert.strictEqual(histBData.length, 0);

    // User A /api/v1/analytics shows 2400s, User B shows 0s
    const v1A = await (
      await fetch(`${baseUrl}/api/v1/analytics`, {
        headers: { Authorization: `Bearer ${userA.token}` },
      })
    ).json();
    const v1B = await (
      await fetch(`${baseUrl}/api/v1/analytics`, {
        headers: { Authorization: `Bearer ${userB.token}` },
      })
    ).json();

    assert.strictEqual(v1A.accomplishments.weeklyRecordedSeconds, 2400);
    assert.strictEqual(v1B.accomplishments.weeklyRecordedSeconds, 0);
  });
});
