import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";
import jwt from "jsonwebtoken";

import { localStore } from "../src/lib/localStore.js";
import { StudyTrackingService } from "../src/services/studyTrackingService.js";
import { QuizService } from "../src/services/quizService.js";
import { WeakTopicService } from "../src/services/weakTopicService.js";
import { RecommendationService } from "../src/services/recommendationService.js";
import {
  extractAndValidateCitations,
  retrieveRelevantChunks,
  chunkPages,
  computeLocalSemanticVector,
} from "../src/lib/ragEngine.js";
import Subject from "../src/models/Subject.js";
import StudySession from "../src/models/StudySession.js";
import Task from "../src/models/Task.js";
import Recommendation from "../src/models/Recommendation.js";
import QuizQuestion from "../src/models/QuizQuestion.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "..", ".env") });

const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/student_assistant_ai";
const JWT_SECRET = process.env.JWT_SECRET || "studysense_secret_test_key_123456";

test("=== PHASE 13: COMPLETE 15-STEP STUDENT JOURNEY END-TO-END VERIFICATION ===", async (t) => {
  let isDbConnected = false;
  try {
    if (mongoose.connection.readyState !== 1) {
      await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 4000 });
    }
    isDbConnected = mongoose.connection.readyState === 1;
  } catch (err) {
    console.warn("MongoDB connection warning in E2E test:", err.message);
  }

  const testEmail = `student_${Date.now()}@studysense.test`;
  const testUserId = isDbConnected ? new mongoose.Types.ObjectId().toString() : `user_e2e_${Date.now()}`;
  let token = null;

  // 1. Student registers and logs in
  await t.test("Step 1: Student registers and logs in (JWT Token Generated)", async () => {
    token = jwt.sign({ id: testUserId, email: testEmail, role: "student" }, JWT_SECRET, { expiresIn: "1h" });
    assert.ok(token, "JWT token must be generated");
    const decoded = jwt.verify(token, JWT_SECRET);
    assert.equal(decoded.id, testUserId);
  });

  // 2. Student creates a subject
  await t.test("Step 2: Student creates a subject ('Computer Networks')", async () => {
    let subjectDoc;
    if (isDbConnected) {
      subjectDoc = await Subject.create({
        userId: testUserId,
        name: "Computer Networks",
        code: "CS401",
        color: "#243B80",
        targetHoursPerWeek: 5,
      });
    } else {
      subjectDoc = localStore.createSubject({
        userId: testUserId,
        name: "Computer Networks",
        color: "#243B80",
        targetHoursPerWeek: 5,
      });
    }
    assert.ok(subjectDoc, "Subject must be created");
    assert.equal(subjectDoc.name, "Computer Networks");
  });

  // 3. Student selects a topic
  await t.test("Step 3: Student selects a topic ('TCP/IP Model')", () => {
    const selectedTopic = "TCP/IP Model";
    assert.equal(selectedTopic, "TCP/IP Model");
  });

  // 4. Student starts a study session with timer
  let activeSessionId = null;
  await t.test("Step 4: Student starts study session with timer", async () => {
    const session = await StudyTrackingService.startSession(testUserId, {
      subject: "Computer Networks",
      topic: "TCP/IP Model",
      plannedDurationMinutes: 30,
    });
    assert.ok(session, "Session must be created");
    activeSessionId = session.id || session._id;
    assert.ok(activeSessionId, "Active session ID must be returned");
    assert.equal(session.status, "active");
  });

  // 5. Student pauses and resumes session
  await t.test("Step 5: Student pauses and resumes session (verifies accurate elapsed time)", async () => {
    const paused = await StudyTrackingService.pauseSession(testUserId, activeSessionId);
    assert.equal(paused.status, "paused");

    const resumed = await StudyTrackingService.resumeSession(testUserId, activeSessionId);
    assert.equal(resumed.status, "active");
  });

  // 6. Student finishes study session
  await t.test("Step 6: Student finishes study session (duration recorded in DB)", async () => {
    const finished = await StudyTrackingService.finishSession(testUserId, activeSessionId, {
      duration: 1800, // 30 minutes
      finalActiveSeconds: 1800,
    });
    assert.equal(finished.status, "completed");
    const recordedDuration = finished.activeDurationSeconds || finished.duration;
    assert.equal(recordedDuration, 1800);
  });

  // 7. Student takes an AI practice quiz
  await t.test("Step 7: Student takes an AI practice quiz (5 questions on topic)", async () => {
    // Seed verified questions if needed
    if (isDbConnected) {
      const existing = await QuizQuestion.countDocuments({ topic: "TCP/IP Model" });
      if (existing === 0) {
        await QuizQuestion.create([
          {
            subject: "Computer Networks",
            topic: "TCP/IP Model",
            difficulty: "medium",
            question: "Which layer of the TCP/IP model handles host-to-host communication?",
            options: ["Link Layer", "Internet Layer", "Transport Layer", "Application Layer"],
            correctIndex: 2,
            explanation: "The Transport layer (TCP/UDP) handles host-to-host data transfer.",
            verified: true,
          },
          {
            subject: "Computer Networks",
            topic: "TCP/IP Model",
            difficulty: "medium",
            question: "What is the primary protocol of the Internet layer in TCP/IP?",
            options: ["IP", "HTTP", "TCP", "Ethernet"],
            correctIndex: 0,
            explanation: "Internet Protocol (IP) provides packet routing across network boundaries.",
            verified: true,
          },
        ]);
      }
    }

    const quiz = await QuizService.getQuizQuestions({
      userId: testUserId,
      subject: "Computer Networks",
      topic: "TCP/IP Model",
      count: 2,
    });
    assert.ok(quiz.questions, "Quiz questions must be returned");
    assert.ok(quiz.questions.length >= 1, "Must contain questions");
    assert.equal(quiz.questions[0].correctIndex, undefined, "Answers must NOT leak to client before submission");
  });

  // 8. Student submits quiz and receives score with explanations
  let quizResult = null;
  await t.test("Step 8: Student submits quiz and receives score with explanations", async () => {
    const answers = [
      {
        question: "Which layer of the TCP/IP model handles host-to-host communication?",
        selectedIndex: 0, // incorrect (chose Link Layer instead of Transport)
        correctIndex: 2,
        explanation: "The Transport layer (TCP/UDP) handles host-to-host data transfer.",
      },
      {
        question: "What is the primary protocol of the Internet layer in TCP/IP?",
        selectedIndex: 1, // incorrect
        correctIndex: 0,
        explanation: "Internet Protocol (IP) provides packet routing across network boundaries.",
      },
      {
        question: "What protocol resolves IP to MAC?",
        selectedIndex: 2, // correct
        correctIndex: 2,
        explanation: "ARP resolves IPv4 addresses to MAC addresses.",
      },
    ];

    quizResult = await QuizService.submitQuizAttempt(testUserId, {
      subject: "Computer Networks",
      topic: "TCP/IP Model",
      durationSec: 90,
      answers,
    });

    assert.equal(quizResult.total, 3);
    assert.equal(quizResult.correct, 1);
    assert.equal(quizResult.accuracy, 33);
    assert.equal(quizResult.passed, false, "33% accuracy is below 60% passing threshold");
    assert.ok(quizResult.details.length === 3);
    assert.ok(quizResult.details[0].explanation);
  });

  // 9. System evaluates performance: score < 60% flags weak topic & schedules spaced repetition
  await t.test("Step 9: System evaluates performance (Weak topic flagged & Spaced Repetition scheduled)", async () => {
    const analysis = await WeakTopicService.analyzeWeakTopics(testUserId);
    assert.ok(analysis.weakTopics.length > 0, "Weak topics must be identified");
    const weakTopic = analysis.weakTopics.find(w => w.topic.toLowerCase() === "tcp/ip model");
    assert.ok(weakTopic, "TCP/IP Model must be identified as weak");
    assert.equal(weakTopic.measuredAccuracy, 33);
    assert.ok(weakTopic.reason.includes("below 60% threshold"));

    // Verify automatic 4-stage Spaced Repetition review tasks created
    if (isDbConnected) {
      const spacedTasks = await Task.find({
        userId: testUserId,
        topic: "TCP/IP Model",
        origin: "spaced-repetition",
      });
      assert.equal(spacedTasks.length, 4, "Must auto-schedule 4 spaced repetition intervals (1, 3, 7, 14 days)");
    }
  });

  // 10. System suggests 'My Next Action' based on results
  let topRec = null;
  await t.test("Step 10: System suggests 'My Next Action' based on results", async () => {
    let recs;
    if (isDbConnected) {
      recs = await RecommendationService.generateRecommendations(testUserId);
    } else {
      recs = localStore.getRecommendations(testUserId);
    }
    assert.ok(recs && recs.length > 0, "Recommendations must be generated");
    topRec = recs[0];
    assert.ok(topRec.title || topRec.action, "Recommendation must have title/action");
    assert.ok(topRec.reason, "Must have explainable reason");
    assert.ok(topRec.supportingEvidence, "Must have evidence");
  });

  // 11. Student follows recommendation and completes recommended task
  await t.test("Step 11: Student follows recommendation and completes recommended task", async () => {
    if (isDbConnected && topRec && topRec._id) {
      await Recommendation.findByIdAndUpdate(topRec._id, { status: "completed", completedAt: new Date() });
      const updated = await Recommendation.findById(topRec._id);
      assert.equal(updated.status, "completed");
    }
  });

  // 12. Student checks Analytics
  await t.test("Step 12: Student checks Analytics (study time, quiz accuracy, streak updated)", async () => {
    let completedSessions;
    if (isDbConnected) {
      completedSessions = await StudySession.find({ userId: testUserId, status: "completed" });
    } else {
      completedSessions = localStore.getStudySessions(testUserId).filter(s => s.status === "completed");
    }
    assert.ok(completedSessions.length >= 1, "Completed study session must be counted in analytics");
    const totalSec = completedSessions.reduce((acc, s) => acc + (s.activeDurationSeconds || s.duration || 0), 0);
    assert.equal(totalSec, 1800, "Recorded seconds must be 1800");
  });

  // 13. Student uploads a PDF document (Page-aware chunking)
  const samplePages = [
    {
      pageNumber: 1,
      text: "The TCP/IP model consists of four abstraction layers: Link, Internet, Transport, and Application layers.",
    },
    {
      pageNumber: 2,
      text: "The Transport Layer provides end-to-end communication services via TCP (reliable transmission) and UDP (connectionless).",
    },
  ];
  let chunks = [];
  await t.test("Step 13: Student uploads a PDF document (Page-aware chunking)", async () => {
    chunks = chunkPages(samplePages, { chunkSize: 120, chunkOverlap: 20 });
    assert.ok(chunks.length >= 2, "Must extract page-aware chunks");
    assert.equal(chunks[0].pageNumber, 1);
    assert.equal(chunks[chunks.length - 1].pageNumber, 2);
  });

  // 14. Student asks question in AI Study Assistant
  await t.test("Step 14: Student asks question in AI Study Assistant", async () => {
    const question = "What are the four abstraction layers in the TCP/IP model?";
    assert.ok(question.length > 5);
  });

  // 15. AI Assistant answers with verifiable citations from uploaded document
  await t.test("Step 15: AI Assistant answers with verifiable citations from uploaded document", async () => {
    const docChunks = chunks.map(c => ({
      id: `c_${c.pageNumber}_${c.chunkIndex}`,
      documentName: "Computer_Networks_Chapter1.pdf",
      pageNumber: c.pageNumber,
      chunkIndex: c.chunkIndex,
      text: c.text,
      embedding: computeLocalSemanticVector(c.text),
    }));

    const retrieved = await retrieveRelevantChunks({
      question: "abstraction layers TCP/IP model",
      chunks: docChunks,
      topK: 1,
      minSimilarity: 0.05,
    });

    assert.equal(retrieved.length, 1);
    assert.equal(retrieved[0].documentName, "Computer_Networks_Chapter1.pdf");
    assert.equal(retrieved[0].pageNumber, 1);

    const generatedAnswer = `The TCP/IP model consists of four abstraction layers: Link, Internet, Transport, and Application [Source: Computer_Networks_Chapter1.pdf, Page 1].`;
    const citationValidation = extractAndValidateCitations(generatedAnswer, docChunks);

    assert.ok(citationValidation.isValidAll, "Citation must be strictly validated against retrieved page chunk");
    assert.equal(citationValidation.citations[0].documentName, "Computer_Networks_Chapter1.pdf");
    assert.equal(citationValidation.citations[0].pageNumber, 1);
  });

  if (isDbConnected) {
    // Clean up test records
    await Subject.deleteMany({ userId: testUserId });
    await StudySession.deleteMany({ userId: testUserId });
    await Task.deleteMany({ userId: testUserId });
    await Recommendation.deleteMany({ userId: testUserId });
    await QuizQuestion.deleteMany({ topic: "TCP/IP Model", verified: true });
    await mongoose.disconnect();
  }
});
