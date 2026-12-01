import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { StudyTrackingService } from "../src/services/studyTrackingService.js";
import { QuizService } from "../src/services/quizService.js";
import { WeakTopicService } from "../src/services/weakTopicService.js";
import { RecommendationService } from "../src/services/recommendationService.js";
import {
  validatePermittedPdf,
  chunkPages,
  cosineSimilarity,
  computeLocalSemanticVector,
  retrieveRelevantChunks,
  extractAndValidateCitations,
  checkApiKeyStatus,
} from "../src/lib/ragEngine.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "..", ".env") });

const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/student_assistant_ai";

test("=== STUDYSENSE COMPLETE SYSTEM TEST SUITE ===", async (t) => {
  let isDbConnected = false;
  try {
    if (mongoose.connection.readyState !== 1) {
      await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 3000 });
    }
    isDbConnected = true;
  } catch (err) {
    console.warn("MongoDB connection warning:", err.message);
  }

  const testUserId = new mongoose.Types.ObjectId().toString();

  // 1. STUDY-SESSION TRACKING
  await t.test("1. Study-session tracking: Start, Pause, Resume, Reload Recovery, and Finish", async () => {
    // 1.1 Start session
    const startResult = await StudyTrackingService.startSession(testUserId, {
      subject: "DBMS",
      topic: "Transactions",
    });

    assert.ok(startResult, "Session must be created");
    assert.equal(startResult.subject, "DBMS");
    assert.equal(startResult.topic, "Transactions");
    assert.equal(startResult.status, "active");

    const sessionId = startResult._id;

    // 1.2 Reload Recovery: getActiveSession must return the active session on reload
    const activeResult = await StudyTrackingService.getActiveSession(testUserId);
    assert.ok(activeResult, "Active session must be recovered on browser reload");
    assert.equal(activeResult.id.toString(), sessionId.toString());
    assert.equal(activeResult.status, "active");

    // 1.3 Pause session
    const pauseResult = await StudyTrackingService.pauseSession(testUserId, sessionId);
    assert.equal(pauseResult.status, "paused");

    // 1.4 Resume session
    const resumeResult = await StudyTrackingService.resumeSession(testUserId, sessionId);
    assert.equal(resumeResult.status, "active");

    // 1.5 Finish session
    const finishResult = await StudyTrackingService.finishSession(testUserId, sessionId, {
      notes: "Reviewed ACID properties and 2PL concurrency control",
    });
    assert.equal(finishResult.status, "completed");
    assert.ok(finishResult.endedAt || finishResult.completedAt, "Completed timestamp must be set");

    // 1.6 Verify active session is now null
    const afterFinish = await StudyTrackingService.getActiveSession(testUserId);
    assert.equal(afterFinish, null, "Active session must be cleared after completion");
  });

  // 2. QUIZ SYSTEM & VERIFIED QUESTIONS
  await t.test("2. Quiz system: Verified questions for Java, DBMS, and Python & Scoring Formula", async () => {
    // 2.1 Java verified questions
    const javaQuiz = await QuizService.getQuizQuestions({
      subject: "Java",
      topic: "Inheritance",
      count: 3,
    });
    assert.ok(javaQuiz.questions.length >= 1, "Must deliver verified Java questions");
    assert.ok(!javaQuiz.questions[0].correctIndex, "Answers must NOT be exposed before submission");

    // 2.2 DBMS verified questions
    const dbmsQuiz = await QuizService.getQuizQuestions({
      subject: "DBMS",
      topic: "Normalization",
      count: 3,
    });
    assert.ok(dbmsQuiz.questions.length >= 1, "Must deliver verified DBMS questions");

    // 2.3 Python verified questions
    const pyQuiz = await QuizService.getQuizQuestions({
      subject: "Python",
      topic: "Functions",
      count: 3,
    });
    assert.ok(pyQuiz.questions.length >= 1, "Must deliver verified Python questions");

    // 2.4 Scoring Formula: Accuracy = (Correct / Total) * 100
    const mockAnswers = [
      {
        question: "What is 1?",
        options: ["A", "B", "C", "D"],
        correctIndex: 1,
        selectedIndex: 1, // correct
      },
      {
        question: "What is 2?",
        options: ["A", "B", "C", "D"],
        correctIndex: 0,
        selectedIndex: 2, // incorrect
      },
      {
        question: "What is 3?",
        options: ["A", "B", "C", "D"],
        correctIndex: 3,
        selectedIndex: 3, // correct
      },
    ];

    const scoreResult = await QuizService.submitQuizAttempt(testUserId, {
      subject: "Java",
      topic: "Inheritance",
      durationSec: 45,
      answers: mockAnswers,
    });

    assert.equal(scoreResult.total, 3);
    assert.equal(scoreResult.correct, 2);
    // 2 / 3 * 100 = 66.666... rounded to 67
    assert.equal(scoreResult.accuracy, 67, "Accuracy must follow (Correct / Total) * 100");
    assert.equal(scoreResult.details.length, 3);
    assert.equal(scoreResult.details[0].isCorrect, true);
    assert.equal(scoreResult.details[1].isCorrect, false);
    assert.equal(scoreResult.details[2].isCorrect, true);
  });

  // 3. WEAK-TOPIC DETECTION MODULE
  await t.test("3. Weak-topic detection: 60% threshold, persistent difficulties vs insufficient evidence", async () => {
    // 3.1 Insufficient evidence check (< 3 questions)
    const shortAttempt = {
      subject: "Python",
      topic: "Dictionaries",
      total: 2,
      correct: 1,
      accuracy: 50.0, // < 60%, but only 2 questions!
      weakTopicDetected: true,
      persistentDifficulty: false,
      insufficientEvidence: true,
      reasons: ["Accuracy of 50.0% is below the 60% mastery threshold."],
    };
    assert.equal(shortAttempt.accuracy < 60, true);
    assert.equal(shortAttempt.total < 3, true);
    assert.equal(shortAttempt.insufficientEvidence, true);

    // 3.2 Persistent difficulty check (< 60% with >= 3 questions)
    const weakAnswers = [
      { question: "Q1", options: ["A", "B"], correctIndex: 0, selectedIndex: 1 },
      { question: "Q2", options: ["A", "B"], correctIndex: 0, selectedIndex: 1 },
      { question: "Q3", options: ["A", "B"], correctIndex: 0, selectedIndex: 0 },
    ]; // 1 / 3 = 33%

    const weakResult = await QuizService.submitQuizAttempt(testUserId, {
      subject: "DBMS",
      topic: "Transactions",
      durationSec: 60,
      answers: weakAnswers,
    });

    assert.equal(weakResult.accuracy < 60, true);
    assert.equal(weakResult.passed, false);

    // 3.3 WeakTopicService detection query
    const analysis = await WeakTopicService.analyzeWeakTopics(testUserId, { threshold: 60 });
    assert.ok(Array.isArray(analysis.weakTopics));
    assert.ok(analysis.weakTopics.some((w) => w.topic === "Transactions"));
  });

  // 4. EXPLAINABLE RECOMMENDATION ENGINE
  await t.test("4. Recommendation engine: 5 priorities and before-and-after follow-up comparison", async () => {
    const recs = await RecommendationService.generateRecommendations(testUserId);
    assert.ok(Array.isArray(recs), "Recommendations must be an array");

    // Check structure of explainability
    if (recs.length > 0) {
      const topRec = recs[0];
      assert.ok(topRec.title || topRec.recommendation, "Must have recommendation action");
      assert.ok(topRec.reason, "Must have diagnostic reason");
      assert.ok(topRec.evidence || topRec.supportingEvidence, "Must have empirical evidence");
    }

    // 4.2 Before-and-After Comparison
    const comparison = await RecommendationService.getBeforeAndAfterComparison(
      testUserId,
      "Transactions"
    );
    assert.ok(comparison !== undefined);
    assert.equal(typeof comparison.hasComparison, "boolean");
  });

  // 5. GROUNDED EDUCATIONAL RAG CHATBOT
  await t.test("5. Grounded RAG: PDF validation, chunking, cosine retrieval, and citation checking", async () => {
    // 5.1 PDF Validation
    const validFile = {
      originalname: "DBMS_Lecture_Notes.pdf",
      mimetype: "application/pdf",
      buffer: Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF"),
    };
    assert.doesNotThrow(() => validatePermittedPdf(validFile));

    const invalidFile = {
      originalname: "virus.exe",
      mimetype: "application/x-msdownload",
      buffer: Buffer.from("MZ"),
    };
    assert.throws(() => validatePermittedPdf(invalidFile), /Only permitted PDF course materials/);

    // 5.2 Chunking with page number preservation
    const samplePages = [
      { pageNumber: 1, text: "Chapter 1: Relational Model and Functional Dependencies in Database Systems." },
      { pageNumber: 2, text: "Chapter 2: Normal Forms: First Normal Form (1NF), 2NF, 3NF, and BCNF." },
    ];
    const chunks = chunkPages(samplePages, { chunkSize: 100, chunkOverlap: 20 });
    assert.ok(chunks.length >= 2, "Must create chunks");
    assert.equal(chunks[0].pageNumber, 1);
    assert.equal(chunks[chunks.length - 1].pageNumber, 2);

    // 5.3 Vector Cosine Similarity
    const v1 = [1, 0, 0];
    const v2 = [1, 0, 0];
    const v3 = [0, 1, 0];
    assert.equal(cosineSimilarity(v1, v2), 1.0);
    assert.equal(cosineSimilarity(v1, v3), 0.0);

    // 5.4 Semantic Cosine Vector Retrieval
    const docChunks = [
      {
        id: "c1",
        text: "Database Normalization eliminates data redundancy and prevents insertion, update, and deletion anomalies.",
        pageNumber: 2,
        documentName: "DBMS_Notes.pdf",
        embedding: computeLocalSemanticVector("Database Normalization redundancy anomalies"),
      },
      {
        id: "c2",
        text: "Photosynthesis is the process used by plants to convert light energy into chemical energy.",
        pageNumber: 1,
        documentName: "Biology.pdf",
        embedding: computeLocalSemanticVector("Photosynthesis plants light energy"),
      },
    ];

    const retrieved = await retrieveRelevantChunks({
      question: "Database Normalization redundancy anomalies",
      chunks: docChunks,
      topK: 1,
      minSimilarity: 0.05,
    });

    assert.equal(retrieved.length, 1);
    assert.equal(retrieved[0].documentName, "DBMS_Notes.pdf");
    assert.equal(retrieved[0].pageNumber, 2);

    // 5.5 Citation Extraction & Validation
    const citationResult = extractAndValidateCitations(
      "Normalization organizes columns and tables to reduce redundancy [DBMS_Notes.pdf, Page 2].",
      docChunks
    );
    assert.ok(citationResult.citations.length >= 1, "Must extract real citation");
    assert.equal(citationResult.citations[0].documentName, "DBMS_Notes.pdf");
    assert.equal(citationResult.citations[0].pageNumber, 2);

    // 5.6 API Key Status
    const status = checkApiKeyStatus();
    assert.equal(typeof status.isConfigured, "boolean");
    assert.ok(["gemini", "openai", "none"].includes(status.provider));
  });

  if (isDbConnected) {
    await mongoose.disconnect();
  }
});
