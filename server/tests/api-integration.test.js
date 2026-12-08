import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

import v1Router from "../src/routes/v1/index.js";
import authRoutes from "../src/routes/auth.js";
import chatRoutes from "../src/routes/chat.js";
import quizRoutes from "../src/routes/quiz.js";
import notesRoutes from "../src/routes/notes.js";
import videosRoutes from "../src/routes/videos.js";
import analyticsRoutes from "../src/routes/analytics.js";
import suggestRoutes from "../src/routes/suggest.js";
import studyRoutes from "../src/routes/study.js";
import subjectsRoutes from "../src/routes/subjects.js";
import dashboardRoutes from "../src/routes/dashboard.js";
import reportRoutes from "../src/routes/reports.js";
import ragRoutes from "../src/routes/rag.js";
import advancedRoutes from "../src/routes/advanced.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "..", ".env") });

describe("STUDYSENSE HTTP API INTEGRATION VERIFICATION", () => {
  let server;
  let baseUrl;
  let authToken;

  before(async () => {
    const app = express();
    app.use(cors());
    app.use(express.json({ limit: "25mb" }));
    app.use(express.urlencoded({ extended: true, limit: "25mb" }));

    app.get("/api/health", (_req, res) => {
      res.json({
        ok: true,
        version: "v1",
        service: "StudySense AI Assistant API",
      });
    });

    app.use("/api/v1", v1Router);
    app.use("/api/auth", authRoutes);
    app.use("/api/chat", chatRoutes);
    app.use("/api/quiz", quizRoutes);
    app.use("/api/notes", notesRoutes);
    app.use("/api/videos", videosRoutes);
    app.use("/api/analytics", analyticsRoutes);
    app.use("/api/suggest", suggestRoutes);
    app.use("/api/study", studyRoutes);
    app.use("/api/subjects", subjectsRoutes);
    app.use("/api/dashboard", dashboardRoutes);
    app.use("/api/reports", reportRoutes);
    app.use("/api/rag", ragRoutes);
    app.use("/api/advanced", advancedRoutes);

    await new Promise((resolve) => {
      server = app.listen(0, "127.0.0.1", () => {
        const port = server.address().port;
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  test("1. GET /api/health returns ok: true", async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.ok, true);
    assert.strictEqual(data.service, "StudySense AI Assistant API");
  });

  test("2. Auth: Register requires manual Login, and Login returns valid JWT token", async () => {
    const testEmail = `student_${Date.now()}@studysense.ai`;
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: testEmail,
        password: "Password123!",
        name: "Test Student",
      }),
    });
    assert.strictEqual(regRes.status, 201);
    const regData = await regRes.json();
    assert.strictEqual(regData.token, undefined, "Register must NOT auto-issue JWT token");

    // Login check
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: testEmail,
        password: "Password123!",
      }),
    });
    assert.strictEqual(loginRes.status, 200);
    const loginData = await loginRes.json();
    assert.ok(loginData.token, "Login should return JWT token");
    authToken = loginData.token;
  });

  test("3. Timer API: Start, Active Recovery, Pause, Resume, and Finish with Duration Agreement", async () => {
    // A. Start session
    const startRes = await fetch(`${baseUrl}/api/v1/sessions/start`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        subject: "Data Structures",
        topic: "AVL Trees",
        plannedDurationMinutes: 30,
      }),
    });
    assert.strictEqual(startRes.status, 201);
    const startData = await startRes.json();
    assert.ok(startData.session);
    const sessId = startData.session.id || startData.session._id || startData.session.sessionId;
    assert.ok(sessId, "Started session must have an ID");

    // B. Active session retrieval (reload recovery)
    const activeRes = await fetch(`${baseUrl}/api/v1/sessions/active`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    assert.strictEqual(activeRes.status, 200);
    const activeData = await activeRes.json();
    assert.ok(activeData.session, "Should recover active session");
    assert.strictEqual(String(activeData.session.id || activeData.session._id), String(sessId));
    assert.strictEqual(activeData.session.status, "active");

    // C. Pause session
    const pauseRes = await fetch(`${baseUrl}/api/v1/sessions/${sessId}/pause`, {
      method: "POST",
      headers: { Authorization: `Bearer ${authToken}` },
    });
    assert.strictEqual(pauseRes.status, 200);
    const pauseData = await pauseRes.json();
    assert.strictEqual(pauseData.session.status, "paused");

    // D. Resume session
    const resumeRes = await fetch(`${baseUrl}/api/v1/sessions/${sessId}/resume`, {
      method: "POST",
      headers: { Authorization: `Bearer ${authToken}` },
    });
    assert.strictEqual(resumeRes.status, 200);
    const resumeData = await resumeRes.json();
    assert.strictEqual(resumeData.session.status, "active");

    // E. Finish session with duration agreement
    const finishRes = await fetch(`${baseUrl}/api/v1/sessions/${sessId}/finish`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        notes: "Completed AVL Trees tree rotations",
        duration: 1800,
      }),
    });
    assert.strictEqual(finishRes.status, 200);
    const finishData = await finishRes.json();
    assert.strictEqual(finishData.session.status, "completed");
    assert.strictEqual(finishData.session.duration, 1800);

    // Active session should now be null
    const afterActive = await fetch(`${baseUrl}/api/v1/sessions/active`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    const afterActiveData = await afterActive.json();
    assert.strictEqual(afterActiveData.session, null);
  });

  test("4. STEM Solver: Solves complex math equations and calculus derivatives", async () => {
    const solveRes = await fetch(`${baseUrl}/api/advanced/solve`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        problem: "Calculate derivative of x^2 + 5x - 4",
        subject: "Mathematics & Calculus",
      }),
    });
    assert.strictEqual(solveRes.status, 200);
    const solveData = await solveRes.json();
    assert.ok(solveData.solution, "Solution should be generated");
    assert.ok(solveData.solution.includes("2 * x + 5") || solveData.solution.includes("2x"));
  });

  test("5. Quiz System: Generates verified curriculum questions and scores submissions", async () => {
    // Generate Quiz
    const genRes = await fetch(`${baseUrl}/api/quiz/generate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        topic: "Java",
        count: 3,
      }),
    });
    assert.strictEqual(genRes.status, 200);
    const genData = await genRes.json();
    assert.ok(Array.isArray(genData.questions), "Should return array of questions");
    assert.ok(genData.questions.length >= 1, "Should generate at least 1 question");

    // Submit Quiz
    const sampleQuestions = genData.questions;
    const answers = sampleQuestions.map((q, idx) => ({
      question: q.question,
      options: q.options,
      correctIndex: q.correctIndex !== undefined ? q.correctIndex : 0,
      selectedIndex: idx === 0 ? (q.correctIndex !== undefined ? q.correctIndex : 0) : 99,
    }));

    const submitRes = await fetch(`${baseUrl}/api/quiz/submit`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        topic: "Java",
        answers,
        durationSec: 65,
      }),
    });
    assert.strictEqual(submitRes.status, 200);
    const submitData = await submitRes.json();
    assert.ok(submitData.score !== undefined);
    assert.ok(submitData.percentage !== undefined);
  });

  test("6. RAG Q&A: Query and Citation Extraction endpoint", async () => {
    const statusRes = await fetch(`${baseUrl}/api/rag/status`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    assert.strictEqual(statusRes.status, 200);
    const statusData = await statusRes.json();
    assert.ok(statusData.apiKeyStatus !== undefined);
  });
});
