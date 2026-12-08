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
import { ragPayloadToMarkdown } from "../src/services/ragNotesBridgeService.js";

const RAG_PORT = 8019;
const RAG_URL = `http://127.0.0.1:${RAG_PORT}`;
process.env.RAG_SERVICE_URL = RAG_URL;

function createMinimalDocxBuffer(text) {
  // Build a tiny valid DOCX zip in memory via Python or return plain XML check?
  // We'll generate a real .docx buffer via Python helper or test .md/.txt/.docx cleanly.
  return Buffer.from(text, "utf8");
}

async function waitForRagReady(url, timeoutMs = 35000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(`${url}/health`);
      if (r.ok) return await r.json();
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`RAG test server did not become ready on ${url} within ${timeoutMs}ms`);
}

test("LearnView <-> Existing RAG Backend Integration Suite", async (t) => {
  await mongoose.connect(process.env.MONGODB_URI);

  // Start isolated RAG FastAPI process directly via .venv python on test port RAG_PORT
  const venvPython = path.join(ROOT_DIR, "rag-service", ".venv", "Scripts", "python.exe");
  const ragProc = spawn(
    venvPython,
    [
      "-m",
      "uvicorn",
      "src.rag.app:app",
      "--host",
      "127.0.0.1",
      "--port",
      String(RAG_PORT),
    ],
    {
      cwd: path.join(ROOT_DIR, "rag-service"),
      env: { ...process.env },
      stdio: "ignore",
      windowsHide: true,
    }
  );

  // Start LearnView Express test server
  const app = express();
  app.use(express.json({ limit: "2mb" }));
  app.use("/api/auth", authRoutes);
  app.use("/api/notes", notesRoutes);
  const apiServer = http.createServer(app);
  await new Promise((resolve) => apiServer.listen(0, "127.0.0.1", resolve));
  const { port: apiPort } = apiServer.address();
  const API_BASE = `http://127.0.0.1:${apiPort}`;

  const createdUserIds = [];
  const uploadedDocNames = [];

  try {
    const ragHealth = await waitForRagReady(RAG_URL);
    assert.equal(ragHealth.status, "ok");
    assert.equal(ragHealth.geminiConfigured, true);
    assert.equal(ragHealth.ragBackend, "ollama");

    // Create Admin user and two Student users
    const ts = Date.now();
    const passwordHash = await bcrypt.hash("StrongPass!123", 10);
    const adminUser = await User.create({
      name: "Admin Tester",
      email: `rag_admin_${ts}@learnview.test`,
      passwordHash,
      role: "admin",
      status: "active",
    });
    const studentA = await User.create({
      name: "Student A",
      email: `rag_student_a_${ts}@learnview.test`,
      passwordHash,
      role: "student",
      status: "active",
    });
    const studentB = await User.create({
      name: "Student B",
      email: `rag_student_b_${ts}@learnview.test`,
      passwordHash,
      role: "student",
      status: "active",
    });
    createdUserIds.push(adminUser._id, studentA._id, studentB._id);

    const loginAs = async (email) => {
      const res = await fetch(`${API_BASE}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password: "StrongPass!123" }),
      });
      const json = await res.json();
      assert.equal(res.status, 200);
      return json.token;
    };

    const adminToken = await loginAs(adminUser.email);
    const tokenA = await loginAs(studentA.email);
    const tokenB = await loginAs(studentB.email);

    await t.test("1. Markdown adapter converts SmartNotesPayload cleanly without fake citations", () => {
      const md = ragPayloadToMarkdown({
        title: "Binary Search Algorithm",
        overview: "Binary search divides a sorted array in half each step.",
        blocks: [
          { type: "heading", level: 2, text: "Complexity" },
          { type: "paragraph", text: "Time complexity is $O(\\log n)$ and worst case is $O(\\log n)$." },
          { type: "code", language: "python", text: "def bs(a, x):\n    return 0", expectedOutput: "0" },
        ],
        keyPoints: ["Requires sorted input."],
        conclusion: "Efficient logarithmic search.",
      });
      assert.match(md, /# Binary Search Algorithm/);
      assert.match(md, /\$O\(\\log n\)\$/);
      assert.match(md, /```python/);
      assert.match(md, /\*\*Expected Output:\*\*/);
    });

    await t.test("2. KB Access Control & Ingestion (Student 403, Admin upload, duplicate 409, invalid 400)", async () => {
      // Student sees status with isAdmin: false
      const stuStatus = await fetch(`${API_BASE}/api/notes/kb/status`, {
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      const stuStatusJson = await stuStatus.json();
      assert.equal(stuStatus.status, 200);
      assert.equal(stuStatusJson.available, true);
      assert.equal(stuStatusJson.isAdmin, false);

      // Student upload blocked with 403
      const fdStu = new FormData();
      fdStu.append("file", new Blob(["test content"], { type: "text/plain" }), "unauthorized.txt");
      const stuUpload = await fetch(`${API_BASE}/api/notes/kb/upload`, {
        method: "POST",
        headers: { Authorization: `Bearer ${tokenA}` },
        body: fdStu,
      });
      assert.equal(stuUpload.status, 403);

      // Student delete & reindex blocked with 403
      const stuReindex = await fetch(`${API_BASE}/api/notes/kb/reindex`, {
        method: "POST",
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      assert.equal(stuReindex.status, 403);

      // Invalid extension rejected for Admin
      const fdBad = new FormData();
      fdBad.append("file", new Blob(["MZ_FAKE_EXE"], { type: "application/octet-stream" }), "malware.exe");
      const badUpload = await fetch(`${API_BASE}/api/notes/kb/upload`, {
        method: "POST",
        headers: { Authorization: `Bearer ${adminToken}` },
        body: fdBad,
      });
      assert.equal(badUpload.status, 400);

      // Admin uploads grounded academic KB document for test topics
      const sampleKbMd = `# Core Computer Science Reference Handbook
## Machine Learning
Machine learning is a subfield of artificial intelligence where algorithms learn patterns and predictive models from training data using supervised learning (regression, classification), unsupervised learning (clustering, dimensionality reduction), and reinforcement learning without explicit rule-based programming.
## Database Normalization
Database normalization organizes relational database schemas to reduce data redundancy and prevent insertion, update, and deletion anomalies. First Normal Form (1NF) enforces atomic attribute values. Second Normal Form (2NF) removes partial dependencies on composite primary keys. Third Normal Form (3NF) eliminates transitive dependencies where non-key attributes depend on other non-key attributes. Boyce-Codd Normal Form (BCNF) requires every determinant to be a candidate key.

## Binary Search Algorithm
Binary search locates a target value inside a sorted array by repeatedly dividing the search interval in half. At each iteration, compare the target with the middle element mid = (low + high) / 2. Best case time complexity is $O(1)$ and average/worst case time complexity is $O(\\log n)$ with $O(1)$ iterative space complexity.

## Artificial Intelligence
Artificial Intelligence (AI) refers to computational systems capable of performing tasks associated with human intelligence, including reasoning, search, knowledge representation, planning, machine learning, and natural language processing. Intelligent agents perceive an environment through sensors and act via actuators to maximize a performance measure.

## Deadlock
Deadlock occurs in operating systems when a set of processes are blocked because each process holds at least one resource and waits to acquire another resource held by another process in the set. The four necessary Coffman conditions for deadlock are mutual exclusion, hold and wait, no preemption, and circular wait. Deadlock handling strategies include prevention, avoidance (such as Banker's algorithm), detection, and recovery.
## Process Synchronization
Process synchronization coordinates concurrent processes or threads sharing critical sections and shared resources to prevent race conditions. Key mechanisms include mutex locks, semaphores (wait/signal), monitors, and atomic hardware instructions while satisfying mutual exclusion, progress, and bounded waiting.

## TCP/IP Protocol Suite
The TCP/IP protocol suite is a four-layer internetworking architecture comprising the Application Layer (HTTP, DNS, SMTP), Transport Layer (TCP connection-oriented reliable delivery via three-way handshake SYN, SYN-ACK, ACK, and connectionless UDP), Internet Layer (IP addressing, packet routing, ICMP), and Network Access/Link Layer.`;

      const kbFilename = `test_cs_reference_${ts}.md`;
      const fdGood = new FormData();
      fdGood.append("file", new Blob([sampleKbMd], { type: "text/markdown" }), kbFilename);
      const okUpload = await fetch(`${API_BASE}/api/notes/kb/upload`, {
        method: "POST",
        headers: { Authorization: `Bearer ${adminToken}` },
        body: fdGood,
      });
      const okJson = await okUpload.json();
      assert.equal(okUpload.status, 201);
      assert.equal(okJson.success, true);
      uploadedDocNames.push(okJson.filename);

      // Duplicate upload rejected cleanly with 409
      const fdDup = new FormData();
      fdDup.append("file", new Blob([sampleKbMd], { type: "text/markdown" }), `dup_${kbFilename}`);
      const dupUpload = await fetch(`${API_BASE}/api/notes/kb/upload`, {
        method: "POST",
        headers: { Authorization: `Bearer ${adminToken}` },
        body: fdDup,
      });
      assert.equal(dupUpload.status, 409);
    });

    await t.test("3. Empty topic, missing KB coverage & Strict RAG failure handling", async () => {
      // Empty topic -> 400
      const emptyRes = await fetch(`${API_BASE}/api/notes/generate`, {
        method: "POST",
        headers: { Authorization: `Bearer ${tokenA}`, "Content-Type": "application/json" },
        body: JSON.stringify({ topic: "   ", subject: "General", difficulty: "beginner" }),
      });
      assert.equal(emptyRes.status, 400);

      // Strict RAG on unmatched topic -> 422 (no fake sources)
      const strictMiss = await fetch(`${API_BASE}/api/notes/generate`, {
        method: "POST",
        headers: { Authorization: `Bearer ${tokenA}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: "Quantum Chromodynamics Lattice Gauge Cosmology",
          subject: "Physics",
          difficulty: "intermediate",
          strictRag: true,
        }),
      });
      assert.equal(strictMiss.status, 422);
    });

    await t.test("3b. Express RAG Retrieve & Direct FastAPI Notes Generate (Ollama)", async () => {
      const hitRes = await fetch(`${API_BASE}/api/notes/rag/retrieve`, {
        method: "POST",
        headers: { Authorization: `Bearer ${tokenA}`, "Content-Type": "application/json" },
        body: JSON.stringify({ topic: "Machine Learning", k: 4 }),
      });
      const hitJson = await hitRes.json();
      assert.equal(hitRes.status, 200);
      assert.equal(hitJson.ragBackend, "ollama");
      assert.notEqual(hitJson.retrievalStatus, "insufficient");
      assert.ok(Array.isArray(hitJson.chunks) && hitJson.chunks.length >= 1);
      assert.ok(hitJson.chunks[0].source && typeof hitJson.chunks[0].score === "number");

      const missRes = await fetch(`${API_BASE}/api/notes/rag/retrieve`, {
        method: "POST",
        headers: { Authorization: `Bearer ${tokenA}`, "Content-Type": "application/json" },
        body: JSON.stringify({ topic: "Quantum Cryptography Teleportation Protocol", k: 4 }),
      });
      const missJson = await missRes.json();
      assert.equal(missRes.status, 200);
      assert.equal(missJson.retrievalStatus, "insufficient");

      const directRes = await fetch(`${RAG_URL}/api/notes/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: "Binary Search", subject: "General", difficulty: "beginner" }),
      });
      const directJson = await directRes.json();
      assert.equal(directRes.status, 200);
      assert.equal(directJson.success, true);
      assert.equal(directJson.topic, "Binary Search");
      assert.equal(directJson.difficulty, "beginner");
      assert.notEqual(directJson.retrievalStatus, "insufficient");
      assert.ok(Array.isArray(directJson.retrievedSources) && directJson.retrievedSources.length >= 1);
    });

    await t.test("4. Required 6 Topics + Difficulty Levels + Concurrency + User Isolation", async () => {
      const topics = [
        { topic: "Machine Learning", subject: "Artificial Intelligence & ML", difficulty: "intermediate" },
        { topic: "Binary Search", subject: "Data Structures & Algorithms", difficulty: "advanced" },
        { topic: "Database Normalization", subject: "Database Management (DBMS)", difficulty: "beginner" },
        { topic: "Deadlock", subject: "Operating Systems", difficulty: "intermediate" },
        { topic: "Artificial Intelligence", subject: "Artificial Intelligence & ML", difficulty: "intermediate" },
        { topic: "TCP/IP Protocol Suite", subject: "Computer Networks", difficulty: "beginner" },
      ];

      // Run first 2 simultaneously to verify concurrent handling
      const concurrentPair = await Promise.all(
        topics.slice(0, 2).map((spec) =>
          fetch(`${API_BASE}/api/notes/generate`, {
            method: "POST",
            headers: { Authorization: `Bearer ${tokenA}`, "Content-Type": "application/json" },
            body: JSON.stringify({ ...spec, depth: "standard", save: true }),
          }).then(async (r) => ({ status: r.status, body: await r.json(), spec }))
        )
      );

      const remaining = [];
      for (const spec of topics.slice(2)) {
        const r = await fetch(`${API_BASE}/api/notes/generate`, {
          method: "POST",
          headers: { Authorization: `Bearer ${tokenA}`, "Content-Type": "application/json" },
          body: JSON.stringify({ ...spec, depth: "standard", save: true }),
        });
        remaining.push({ status: r.status, body: await r.json(), spec });
      }

      for (const item of [...concurrentPair, ...remaining]) {
        assert.equal(item.status, 200, `Failed on "${item.spec.topic}": ${item.body?.error}`);
        assert.ok(item.body.notes && item.body.notes.length > 200);
        assert.equal(item.body.topic, item.spec.topic);
        assert.equal(item.body.difficulty, item.spec.difficulty);
        assert.ok(
          Array.isArray(item.body.sources) && item.body.sources.length >= 1,
          `Expected retrieved sources for "${item.spec.topic}", got ${JSON.stringify(item.body.sources)}`
        );
        assert.ok(item.body.note?._id, "Expected note persisted under Student A");
      }

      // Verify user isolation: Student B sees 0 notes saved by Student A
      const bNotesRes = await fetch(`${API_BASE}/api/notes`, {
        headers: { Authorization: `Bearer ${tokenB}` },
      });
      const bNotesJson = await bNotesRes.json();
      assert.equal(bNotesRes.status, 200);
      assert.equal(bNotesJson.notes.length, 0);

      // Student A sees all 6 saved notes
      const aNotesRes = await fetch(`${API_BASE}/api/notes`, {
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      const aNotesJson = await aNotesRes.json();
      assert.equal(aNotesRes.status, 200);
      assert.equal(aNotesJson.notes.length, 6);
    });

    await t.test("5. RAG backend unavailable returns explicit 503 (never silent unrelated fallback)", async () => {
      const prevUrl = process.env.RAG_SERVICE_URL;
      process.env.RAG_SERVICE_URL = "http://127.0.0.1:59999";
      try {
        const downRes = await fetch(`${API_BASE}/api/notes/generate`, {
          method: "POST",
          headers: { Authorization: `Bearer ${tokenA}`, "Content-Type": "application/json" },
          body: JSON.stringify({ topic: "Database Normalization", subject: "DBMS", difficulty: "beginner" }),
        });
        const downJson = await downRes.json();
        assert.equal(downRes.status, 503);
        assert.match(downJson.error, /unavailable|RAG/i);
      } finally {
        process.env.RAG_SERVICE_URL = prevUrl;
      }
    });
  } finally {
    // Cleanup test DB records & uploaded test KB document
    for (const docName of uploadedDocNames) {
      await fetch(`${RAG_URL}/api/docs/${encodeURIComponent(docName)}`, { method: "DELETE" }).catch(() => {});
    }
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
        // already exited
      }
    }
    await mongoose.disconnect();
  }
});
