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
import Note from "../src/models/Note.js";
import authRoutes from "../src/routes/auth.js";
import notesRoutes from "../src/routes/notes.js";

const RAG_PORT = 8021;
const RAG_URL = `http://127.0.0.1:${RAG_PORT}`;
process.env.RAG_SERVICE_URL = RAG_URL;

async function waitForRagReady(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(`${url}/api/health`);
      if (r.ok) return await r.json();
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`RAG test server did not start on ${url}`);
}

test("Exact Searched Topic Controls AI Notes Generation Across Consecutive Queries", async (t) => {
  await mongoose.connect(process.env.MONGODB_URI);

  const venvPython = path.join(ROOT_DIR, "rag-service", ".venv", "Scripts", "python.exe");
  const ragProc = spawn(
    venvPython,
    ["-m", "uvicorn", "src.rag.app:app", "--host", "127.0.0.1", "--port", String(RAG_PORT)],
    {
      cwd: path.join(ROOT_DIR, "rag-service"),
      env: { ...process.env },
      stdio: "ignore",
      windowsHide: true,
    }
  );

  const app = express();
  app.use(express.json({ limit: "2mb" }));
  app.use("/api/auth", authRoutes);
  app.use("/api/notes", notesRoutes);
  const apiServer = http.createServer(app);
  await new Promise((resolve) => apiServer.listen(0, "127.0.0.1", resolve));
  const { port: apiPort } = apiServer.address();
  const API_BASE = `http://127.0.0.1:${apiPort}`;

  const createdUserIds = [];

  try {
    await waitForRagReady(RAG_URL);

    const ts = Date.now();
    const passwordHash = await bcrypt.hash("StrongPass!123", 10);
    const student = await User.create({
      name: "Topic Control Student",
      email: `exact_topic_${ts}@learnview.test`,
      passwordHash,
      role: "student",
      status: "active",
    });
    createdUserIds.push(student._id);

    const loginRes = await fetch(`${API_BASE}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: student.email, password: "StrongPass!123" }),
    });
    const { token } = await loginRes.json();
    assert.equal(loginRes.status, 200);

    // Consecutive queries across BOTH non-KB topics (no handbook.md leak!) and KB-grounded topics
    const consecutiveQueries = [
      {
        topic: "Machine Learning",
        subject: "General",
        difficulty: "beginner",
        expectKbMatch: false,
        mustMatch: /(machine learning|supervised|unsupervised|training|model|data|prediction)/i,
        mustNotMatch: /(java inheritance|extends keyword|superclass|modulus\s*\(%\)\s*operates only on integers)/i,
      },
      {
        topic: "Deadlock",
        subject: "Operating Systems",
        difficulty: "intermediate",
        expectKbMatch: false,
        mustMatch: /(deadlock|mutual exclusion|hold and wait|circular wait|preemption|resource|process)/i,
        mustNotMatch: /(supervised learning|backpropagation|java inheritance|modulus\s*\(%\))/i,
      },
      {
        topic: "Binary Search",
        subject: "Data Structures & Algorithms",
        difficulty: "advanced",
        expectKbMatch: false,
        mustMatch: /(binary search|sorted|O\(\\log n\)|logarithmic|midpoint|mid)/i,
        mustNotMatch: /(coffman|deadlock|supervised learning|java inheritance)/i,
      },
      {
        topic: "Database Normalization",
        subject: "Database Management (DBMS)",
        difficulty: "intermediate",
        expectKbMatch: false,
        mustMatch: /(normalization|1nf|2nf|3nf|bcnf|dependency|redundancy|anomaly)/i,
        mustNotMatch: /(binary search|deadlock|supervised learning|modulus\s*\(%\))/i,
      },
      {
        topic: "TCP/IP",
        subject: "Computer Networks",
        difficulty: "beginner",
        expectKbMatch: false,
        mustMatch: /(tcp\/ip|tcp|ip|layer|transport|packet|handshake|routing)/i,
        mustNotMatch: /(normal form|1nf|binary search|deadlock|java inheritance)/i,
      },
      {
        topic: "Artificial Intelligence",
        subject: "General",
        difficulty: "intermediate",
        expectKbMatch: false,
        mustMatch: /(artificial intelligence|intelligent agent|reasoning|search|learning|perception)/i,
        mustNotMatch: /(tcp\/ip|three-way handshake|1nf|deadlock|java inheritance)/i,
      },
      {
        // KB-grounded topic actually in handbook.md (C Programming Operators)
        topic: "Arithmetic Operators in C",
        subject: "Computer Science & Engineering",
        difficulty: "beginner",
        expectKbMatch: true,
        mustMatch: /(arithmetic|operator|operand|modulus|addition|subtraction|c)/i,
        mustNotMatch: /(artificial intelligence|tcp\/ip|normalization|deadlock)/i,
      },
    ];

    for (const spec of consecutiveQueries) {
      await t.test(`Generates strictly for "${spec.topic}" (${spec.difficulty}) without carryover`, async () => {
        const res = await fetch(`${API_BASE}/api/notes/generate`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            topic: spec.topic,
            subject: spec.subject,
            difficulty: spec.difficulty,
            depth: "standard",
            save: true,
          }),
        });

        const data = await res.json();
        assert.equal(res.status, 200, `Failed for "${spec.topic}": ${data?.error}`);
        assert.equal(data.topic, spec.topic);
        assert.equal(data.note.topic, spec.topic);
        assert.ok(data.notes.startsWith(`# ${spec.topic}`), `Heading must start with "# ${spec.topic}", got: ${data.notes.slice(0, 80)}`);
        assert.match(data.notes, spec.mustMatch, `Notes for "${spec.topic}" missing core topic concepts`);
        assert.doesNotMatch(data.notes, spec.mustNotMatch, `Notes for "${spec.topic}" carried over unrelated content`);

        if (spec.expectKbMatch) {
          assert.ok(data.sources.includes("handbook.md"), `Expected handbook.md source for "${spec.topic}"`);
          assert.notEqual(data.ragCoverage, "insufficient");
        } else {
          assert.deepEqual(data.sources, [], `Unrelated KB sources leaked for "${spec.topic}": ${JSON.stringify(data.sources)}`);
          assert.equal(data.ragCoverage, "insufficient");
        }
      });
    }
  } finally {
    if (createdUserIds.length > 0) {
      await Note.deleteMany({ userId: { $in: createdUserIds } });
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
        // ignore
      }
    }
    await mongoose.disconnect();
  }
});
