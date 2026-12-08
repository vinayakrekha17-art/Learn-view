import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import path from "node:path";
import { spawn, execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import express from "express";
import dotenv from "dotenv";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..", "..");
dotenv.config({ path: path.join(ROOT_DIR, "server", ".env") });

import User from "../src/models/User.js";
import ChatSession from "../src/models/ChatSession.js";
import authRoutes from "../src/routes/auth.js";
import ragStudioRoutes from "../src/routes/ragStudio.js";
import chatRoutes from "../src/routes/chat.js";
import quizRoutes from "../src/routes/quiz.js";
import notesRoutes from "../src/routes/notes.js";

const RAG_PORT = 8023;
const RAG_URL = `http://127.0.0.1:${RAG_PORT}`;
process.env.RAG_SERVICE_URL = RAG_URL;

async function waitForRagReady(url, timeoutMs = 40000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(`${url}/health`);
      if (r.ok) return await r.json();
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`RAG backend at ${url} did not become ready within ${timeoutMs}ms`);
}

test("RAG Studio Full Integration: Shared Key, Auth Isolation & Gemini Separation", async (t) => {
  assert.ok(process.env.MONGODB_URI, "MONGODB_URI must be set in server/.env");
  assert.ok(process.env.GEMINI_API_KEY, "GEMINI_API_KEY must be set in server/.env");

  await mongoose.connect(process.env.MONGODB_URI);

  const app = express();
  app.use(express.json({ limit: "25mb" }));
  app.use("/api/auth", authRoutes);
  app.use("/api/rag-studio", ragStudioRoutes);
  app.use("/api/chat", chatRoutes);
  app.use("/api/quiz", quizRoutes);
  app.use("/api/notes", notesRoutes);

  const apiServer = http.createServer(app);
  await new Promise((resolve) => apiServer.listen(0, "127.0.0.1", resolve));
  const { port: apiPort } = apiServer.address();
  const API_BASE = `http://127.0.0.1:${apiPort}`;

  const ragDir = path.join(ROOT_DIR, "rag-service");
  const pythonExe = path.join(ragDir, ".venv", "Scripts", "python.exe");

  // Strip GEMINI_API_KEY from inherited process env to prove rag-service loads server/.env directly
  const childEnv = { ...process.env };
  delete childEnv.GEMINI_API_KEY;
  delete childEnv.GOOGLE_API_KEY;

  const ragProc = spawn(
    pythonExe,
    ["-m", "uvicorn", "src.rag.app:app", "--host", "127.0.0.1", "--port", String(RAG_PORT)],
    {
      cwd: ragDir,
      env: childEnv,
      stdio: "ignore",
      windowsHide: true,
    }
  );

  const createdUserIds = [];
  const uploadedDocNames = [];
  const createdRagNoteIds = [];

  try {
    const ragHealth = await waitForRagReady(RAG_URL);
    assert.equal(ragHealth.status, "ok");
    assert.equal(ragHealth.geminiConfigured, true, "RAG must read GEMINI_API_KEY from server/.env");
    assert.equal(ragHealth.ragBackend, "ollama");
    assert.ok(
      !JSON.stringify(ragHealth).includes(process.env.GEMINI_API_KEY),
      "API key must never be exposed in /health response"
    );

    const ts = Date.now();
    const passwordHash = await bcrypt.hash("StrongPass!123", 10);
    const stuA = await User.create({
      name: "Stu A",
      email: `rag_studio_a_${ts}@learnview.test`,
      passwordHash,
      role: "student",
      status: "active",
    });
    const stuB = await User.create({
      name: "Stu B",
      email: `rag_studio_b_${ts}@learnview.test`,
      passwordHash,
      role: "student",
      status: "active",
    });
    createdUserIds.push(stuA._id, stuB._id);

    const loginAs = async (email) => {
      const r = await fetch(`${API_BASE}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password: "StrongPass!123" }),
      });
      const j = await r.json();
      assert.equal(r.status, 200);
      return j.token;
    };

    const tokenA = await loginAs(stuA.email);
    const tokenB = await loginAs(stuB.email);

    await t.test("1. Authentication guards protect all RAG Studio endpoints", async () => {
      for (const ep of ["/api/rag-studio/health", "/api/rag-studio/docs", "/api/rag-studio/notes"]) {
        const res = await fetch(`${API_BASE}${ep}`);
        assert.equal(res.status, 401, `Expected 401 on unauthenticated ${ep}`);
      }
    });

    await t.test("2. Student A uploads private doc & streams RAG+Gemini notes cleanly isolated from Student B", async () => {
      const privateMd = `# Quantum Error Correction Primer
## Shor Nine-Qubit Code
The Shor nine-qubit code protects a single logical qubit against arbitrary single-qubit bit-flip (X) and phase-flip (Z) errors by concatenating three-qubit bit-flip and phase-flip codes. Syndrome measurements detect errors without collapsing the encoded quantum state.
`;
      const fd = new FormData();
      fd.append("file", new Blob([privateMd], { type: "text/markdown" }), `qec_private_${ts}.md`);

      const upRes = await fetch(`${API_BASE}/api/rag-studio/docs/upload`, {
        method: "POST",
        headers: { Authorization: `Bearer ${tokenA}` },
        body: fd,
      });
      const upJson = await upRes.json();
      assert.equal(upRes.status, 200, upJson.detail || JSON.stringify(upJson));
      assert.equal(upJson.ragBackend, "ollama");
      uploadedDocNames.push(upJson.filename);

      // Student A sees uploaded doc; Student B does NOT
      const docsARes = await fetch(`${API_BASE}/api/rag-studio/docs`, {
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      const docsAJson = await docsARes.json();
      assert.ok(docsAJson.documents.some((d) => d.name === upJson.filename));

      const docsBRes = await fetch(`${API_BASE}/api/rag-studio/docs`, {
        headers: { Authorization: `Bearer ${tokenB}` },
      });
      const docsBJson = await docsBRes.json();
      assert.equal(docsBJson.documents.some((d) => d.name === upJson.filename), false);

      // Student B cannot delete Student A's uploaded doc
      const delByB = await fetch(`${API_BASE}/api/rag-studio/docs/${encodeURIComponent(upJson.filename)}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${tokenB}` },
      });
      assert.equal(delByB.status, 403);

      // Student A generates streamed notes via /api/rag-studio/notes/generate-stream
      const streamRes = await fetch(`${API_BASE}/api/rag-studio/notes/generate-stream`, {
        method: "POST",
        headers: { Authorization: `Bearer ${tokenA}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: "Shor Nine-Qubit Code",
          subject: "Quantum Computing",
          unit: "Module 4",
          level: "Intermediate",
          depth: "standard",
          strictRag: false,
          includeDiagrams: true,
          includeImages: false,
        }),
      });
      assert.equal(streamRes.status, 200);
      const sseText = await streamRes.text();
      assert.match(sseText, /event: progress/);
      assert.match(sseText, /event: complete/);

      const completeLine = sseText
        .split("\n\n")
        .reverse()
        .find((frame) => frame.includes("event: complete"));
      assert.ok(completeLine, "Expected complete SSE frame");
      const dataLine = completeLine.split("\n").find((l) => l.startsWith("data:"));
      const parsed = JSON.parse(dataLine.slice(5).trim());
      assert.equal(parsed.success, true);
      const note = parsed.data;
      createdRagNoteIds.push(note.id);

      assert.match(note.title + " " + JSON.stringify(note.blocks), /shor|qubit|error/i);
      assert.ok(Array.isArray(note.sources) && note.sources.some((s) => s.includes(`qec_private_${ts}.md`)));

      // Edit saved RAG note as Student A
      const putRes = await fetch(`${API_BASE}/api/rag-studio/notes/${encodeURIComponent(note.id)}`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${tokenA}`, "Content-Type": "application/json" },
        body: JSON.stringify({ conclusion: "Verified edited conclusion for QEC." }),
      });
      const putJson = await putRes.json();
      assert.equal(putRes.status, 200);
      assert.equal(putJson.data.conclusion, "Verified edited conclusion for QEC.");

      // Student B cannot view or delete Student A's note
      const getByB = await fetch(`${API_BASE}/api/rag-studio/notes/${encodeURIComponent(note.id)}`, {
        headers: { Authorization: `Bearer ${tokenB}` },
      });
      assert.equal(getByB.status, 404);

      const listB = await fetch(`${API_BASE}/api/rag-studio/notes`, {
        headers: { Authorization: `Bearer ${tokenB}` },
      });
      const listBJson = await listB.json();
      assert.equal(listBJson.data.some((n) => n.id === note.id), false);
    });

    await t.test("3. Chat, Quiz & Videos keep using LearnView Gemini/DB independently even when RAG is unreachable", async () => {
      const prevUrl = process.env.RAG_SERVICE_URL;
      process.env.RAG_SERVICE_URL = "http://127.0.0.1:59998";
      try {
        // AI Notes RAG Studio MUST report 503 when RAG is down
        const ragDown = await fetch(`${API_BASE}/api/rag-studio/health`, {
          headers: { Authorization: `Bearer ${tokenA}` },
        });
        assert.equal(ragDown.status, 503);

        // AI Chat uses server/src/lib/ai.js (Gemini) directly
        const chatRes = await fetch(`${API_BASE}/api/chat/send`, {
          method: "POST",
          headers: { Authorization: `Bearer ${tokenA}`, "Content-Type": "application/json" },
          body: JSON.stringify({ message: "Define Binary Search in one sentence." }),
        });
        const chatJson = await chatRes.json();
        assert.equal(chatRes.status, 200, chatJson.error || JSON.stringify(chatJson));
        assert.ok(chatJson.reply && chatJson.reply.length > 10);

        // AI Quiz uses QuizService + server/src/lib/ai.js directly
        const quizRes = await fetch(`${API_BASE}/api/quiz/generate`, {
          method: "POST",
          headers: { Authorization: `Bearer ${tokenA}`, "Content-Type": "application/json" },
          body: JSON.stringify({ topic: "Binary Search", difficulty: "beginner", count: 3 }),
        });
        const quizJson = await quizRes.json();
        assert.equal(quizRes.status, 200, quizJson.error || JSON.stringify(quizJson));
        assert.ok(Array.isArray(quizJson.questions) && quizJson.questions.length === 3);

        // Video personal notes CRUD uses Mongo Note collection directly
        const vidNotesRes = await fetch(`${API_BASE}/api/notes?source=video`, {
          headers: { Authorization: `Bearer ${tokenA}` },
        });
        assert.equal(vidNotesRes.status, 200);
      } finally {
        process.env.RAG_SERVICE_URL = prevUrl;
      }
    });
  } finally {
    for (const nid of createdRagNoteIds) {
      await fetch(`${RAG_URL}/api/notes/${encodeURIComponent(nid)}`, { method: "DELETE" }).catch(() => {});
    }
    for (const docName of uploadedDocNames) {
      await fetch(`${RAG_URL}/api/docs/${encodeURIComponent(docName)}`, { method: "DELETE" }).catch(() => {});
    }
    if (createdUserIds.length > 0) {
      await ChatSession.deleteMany({ userId: { $in: createdUserIds } });
      await User.deleteMany({ _id: { $in: createdUserIds } });
    }
    apiServer.close();
    if (ragProc?.pid) {
      try {
        if (process.platform === "win32") {
          execSync(`taskkill /PID ${ragProc.pid} /T /F`, { stdio: "ignore" });
        } else {
          ragProc.kill("SIGTERM");
        }
      } catch {
        // already exited
      }
    }
    await mongoose.disconnect();
  }
});
