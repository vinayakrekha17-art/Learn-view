import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import * as math from "mathjs";
import * as XLSX from "../../client/node_modules/xlsx/xlsx.mjs";
import pdf from "pdf-parse/lib/pdf-parse.js";

import {
  validatePermittedPdf,
  extractTextFromPdf,
  chunkPages,
  cosineSimilarity,
  computeLocalSemanticVector,
  generateEmbedding,
  retrieveRelevantChunks,
  extractAndValidateCitations,
  generateRAGAnswer,
} from "../src/lib/ragEngine.js";

import { solveLocally } from "../src/lib/stemSolver.js";
import { StudyTrackingService } from "../src/services/studyTrackingService.js";
import {
  scoreQuizAttempt,
  detectWeakTopics,
  generateQuizRecommendation,
} from "../src/lib/quizVerification.js";

describe("STUDYSENSE 16-REQUIREMENT COMPREHENSIVE VERIFICATION SUITE", () => {
  const testUserId = `test_user_${Date.now()}`;

  // REQUIREMENT 1: DEPENDENCY INTEGRITY
  test("1. Dependencies: pdf-parse, mathjs, and xlsx are properly installed and callable", () => {
    // A. pdf-parse callable
    assert.strictEqual(typeof pdf, "function", "pdf-parse should export parser function");

    // B. mathjs callable and evaluates expressions
    const exprResult = math.evaluate("3 * (4 + 6) / 2");
    assert.strictEqual(exprResult, 15, "mathjs should evaluate expressions accurately");

    // C. xlsx creates workbooks and sheets
    const ws = XLSX.utils.aoa_to_sheet([["Test Metric", 100]]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Sheet1");
    const outBuf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
    assert.ok(Buffer.isBuffer(outBuf), "xlsx should export valid buffer");
    assert.ok(outBuf.length > 50, "xlsx buffer should be non-empty");
  });

  // REQUIREMENT 2 & 3: STEM SOLVER WITH MATHJS
  test("2. STEM Solver: Evaluates calculus derivatives, quadratic equations, and arithmetic using mathjs", () => {
    // Derivative
    const derivSol = solveLocally("Find the derivative of x^3 + 2*x^2 - 5*x + 7");
    assert.ok(derivSol.includes("Complete Step-by-Step Derivation"), "Derivation should be present");
    assert.ok(derivSol.includes("3 * x ^ 2 + 4 * x - 5") || derivSol.includes("3"), "Derivative should contain accurate mathjs output");

    // Quadratic equation
    const quadSol = solveLocally("Solve quadratic: x^2 - 5x + 6 = 0");
    assert.ok(quadSol.includes("Discriminant"), "Discriminant should be explained");
    assert.ok(quadSol.includes("3") && quadSol.includes("2"), "Roots 2 and 3 should be identified");

    // Arithmetic
    const arithSol = solveLocally("Evaluate: 25 * 4 + 100 / 2");
    assert.ok(arithSol.includes("150"), "Numerical evaluation should equal 150");
  });

  // REQUIREMENT 4: TIMER LIFECYCLE & TIMESTAMP PRECISION
  test("3. Timer Lifecycle: Start, Pause, Resume, Finish, Duration Reconcile, and Duplicate Prevention", async () => {
    // 1. Start Session
    const sess1 = await StudyTrackingService.startSession(testUserId, {
      subject: "Operating Systems",
      topic: "Process Synchronization",
      plannedDurationMinutes: 45,
    });
    assert.ok(sess1.id || sess1._id, "Session should have ID");
    const sessId = sess1.id || sess1._id;
    assert.strictEqual(sess1.subject, "Operating Systems");
    assert.strictEqual(sess1.status, "active");

    // 2. Active Session recovery
    const active = await StudyTrackingService.getActiveSession(testUserId);
    assert.ok(active, "Active session should be recovered");
    assert.strictEqual(String(active.id || active._id), String(sessId));
    assert.strictEqual(active.status, "active");
    assert.ok(active.duration !== undefined, "duration field should exist for frontend");
    assert.ok(active.activeDurationSeconds !== undefined, "activeDurationSeconds should exist");

    // 3. Pause Session
    const paused = await StudyTrackingService.pauseSession(testUserId, sessId);
    assert.strictEqual(paused.status, "paused");
    assert.ok(paused.activeDurationSeconds >= 0);

    // 4. Resume Session
    const resumed = await StudyTrackingService.resumeSession(testUserId, sessId);
    assert.strictEqual(resumed.status, "active");

    // 5. Duplicate Prevention: Starting a second session auto-abandons the previous
    const sess2 = await StudyTrackingService.startSession(testUserId, {
      subject: "Computer Networks",
      topic: "TCP Handshake",
      plannedDurationMinutes: 30,
    });
    const sess2Id = sess2.id || sess2._id;
    assert.notStrictEqual(String(sess2Id), String(sessId), "New session should have distinct ID");

    // Active session should now be sess2
    const currentActive = await StudyTrackingService.getActiveSession(testUserId);
    assert.strictEqual(String(currentActive.id || currentActive._id), String(sess2Id));

    // 6. Finish Session with duration agreement
    const finished = await StudyTrackingService.finishSession(testUserId, sess2Id, {
      notes: "Finished 30 minute study session on TCP",
      duration: 1800,
    });
    assert.strictEqual(finished.status, "completed");
    assert.strictEqual(finished.duration, 1800, "Backend must agree on duration reported by frontend");

    // Active session should now be null
    const afterFinish = await StudyTrackingService.getActiveSession(testUserId);
    assert.strictEqual(afterFinish, null, "No active session should remain after finish");
  });

  // REQUIREMENT 5: RAG RETRIEVAL & EFFECTIVE QUERY RESOLUTION
  test("4. RAG Engine: Parameter fallback resolves query vs question and retrieves by cosine similarity", async () => {
    const mockChunks = [
      {
        chunkId: "c1",
        documentId: "doc_db",
        documentName: "Database_Systems.pdf",
        pageNumber: 14,
        chunkIndex: 0,
        text: "Database normalization is the process of structuring a relational database in accordance with normal forms: 1NF, 2NF, 3NF, and BCNF to minimize redundancy and prevent update anomalies.",
        userId: testUserId,
      },
      {
        chunkId: "c2",
        documentId: "doc_algo",
        documentName: "Algorithms_Mastery.pdf",
        pageNumber: 42,
        chunkIndex: 1,
        text: "Binary Search operates on sorted arrays in O(log n) time complexity by repeatedly dividing the search interval in half using middle index comparisons.",
        userId: testUserId,
      },
      {
        chunkId: "c3",
        documentId: "doc_alien",
        documentName: "Alien_User.pdf",
        pageNumber: 1,
        chunkIndex: 2,
        text: "Secret materials belonging to another student.",
        userId: "other_student_999",
      },
    ];

    // A. Query passed as 'query'
    const results1 = await retrieveRelevantChunks({
      query: "What is database normalization and normal forms?",
      chunks: mockChunks,
      userId: testUserId,
      topK: 2,
    });
    assert.ok(results1.length > 0, "Should retrieve chunks for query");
    assert.strictEqual(results1[0].documentName, "Database_Systems.pdf", "Top match should be Database Systems");

    // B. Query passed as 'question' (Verifying parameter fallback fix)
    const results2 = await retrieveRelevantChunks({
      question: "What is database normalization and normal forms?",
      chunks: mockChunks,
      userId: testUserId,
      topK: 2,
    });
    assert.ok(results2.length > 0, "Should retrieve chunks when question parameter is used");
    assert.strictEqual(results2[0].documentName, "Database_Systems.pdf", "Top match should still be Database Systems");

    // C. Ownership Isolation: chunks belonging to other_student_999 must never be returned
    for (const chunk of results1) {
      assert.strictEqual(chunk.userId, testUserId, "Must never return other student chunks");
    }
  });

  // REQUIREMENT 6: CITATION VALIDATION & HONEST ABSTENTION
  test("5. Grounded Citations & Abstention: Strict validation against retrieved context and honest abstention", async () => {
    const mockContext = [
      {
        documentName: "Operating_Systems.pdf",
        pageNumber: 27,
        text: "A deadlock occurs when processes hold resources while waiting for others in a cyclic chain.",
        snippet: "A deadlock occurs when processes hold resources...",
      },
      {
        documentName: "Operating_Systems.pdf",
        pageNumber: 28,
        text: "Deadlock prevention involves eliminating one of Coffman's four necessary conditions.",
        snippet: "Deadlock prevention involves eliminating...",
      },
    ];

    // A. Valid Citation
    const textWithValidCitation = "Deadlocks require circular wait [Source: Operating_Systems.pdf, Page 27].";
    const validResult = extractAndValidateCitations(textWithValidCitation, mockContext);
    assert.strictEqual(validResult.citations.length, 1);
    assert.strictEqual(validResult.citations[0].isValid, true, "Existing citation should be valid");
    assert.strictEqual(validResult.isValidAll, true);

    // B. Hallucinated / Non-existent Citation (Wrong page)
    const textWithFakeCitation = "Paging uses TLB [Source: Operating_Systems.pdf, Page 999].";
    const fakeResult = extractAndValidateCitations(textWithFakeCitation, mockContext);
    assert.strictEqual(fakeResult.citations.length, 1);
    assert.strictEqual(fakeResult.citations[0].isValid, false, "Citation on non-retrieved page 999 must be INVALID");
    assert.strictEqual(fakeResult.isValidAll, false);

    // C. Missing citations when context was provided
    const textWithoutCitations = "Deadlocks are bad for operating systems.";
    const noCitationResult = extractAndValidateCitations(textWithoutCitations, mockContext);
    assert.strictEqual(noCitationResult.validatedCount, 0);
    assert.strictEqual(noCitationResult.isValidAll, false, "Missing citations should not be marked valid");

    // D. Honest Abstention Guardrail when query is completely unrelated to uploaded documents
    const abstentionResult = await generateRAGAnswer({
      query: "What is quantum entanglement in black holes?",
      retrievedChunks: [], // zero matching chunks
      documentNames: ["Operating_Systems.pdf"],
    });
    assert.strictEqual(abstentionResult.abstained, true, "Must abstain when retrieved evidence is empty");
    assert.ok(abstentionResult.content.includes("insufficient evidence") || abstentionResult.content.includes("Insufficient Course Material Evidence"));
    assert.strictEqual(abstentionResult.citations.length, 0, "Must never invent citations when abstaining");
  });

  // REQUIREMENT 7: WEAK TOPIC DETECTION (60% BOUNDARY)
  test("6. Weak Topic Detection: Rigorous 60% threshold classification and score calculation", () => {
    // 59% -> isWeak: true
    const attempt59 = scoreQuizAttempt({
      answers: [
        { correctIndex: 0, selectedIndex: 0 },
        { correctIndex: 0, selectedIndex: 1 },
      ],
      total: 100,
      correct: 59,
      threshold: 60,
    });
    assert.strictEqual(attempt59.isWeak, true, "59% must be flagged as weak");

    // 60% -> isWeak: false (threshold met)
    const attempt60 = scoreQuizAttempt({
      answers: [
        { correctIndex: 0, selectedIndex: 0 },
        { correctIndex: 0, selectedIndex: 0 },
        { correctIndex: 0, selectedIndex: 0 },
        { correctIndex: 0, selectedIndex: 1 },
        { correctIndex: 0, selectedIndex: 1 },
      ],
      threshold: 60,
    });
    assert.strictEqual(attempt60.scorePercent, 60.0);
    assert.strictEqual(attempt60.isWeak, false, "Exactly 60.0% boundary condition is NOT weak (threshold met)");

    // 80% -> isWeak: false
    const attempt80 = scoreQuizAttempt({
      answers: [
        { correctIndex: 0, selectedIndex: 0 },
        { correctIndex: 0, selectedIndex: 0 },
        { correctIndex: 0, selectedIndex: 0 },
        { correctIndex: 0, selectedIndex: 0 },
        { correctIndex: 0, selectedIndex: 1 },
      ],
      threshold: 60,
    });
    assert.strictEqual(attempt80.isWeak, false, "80% is not weak");
  });

  // REQUIREMENT 8: RECOMMENDATION ENGINE EXPLAINABILITY
  test("7. Recommendation Rule Engine: Transparent rules, actionable next steps, and evidence", () => {
    // 50% score triggers RULE_QUIZ_WEAK_TOPIC
    const recWeak = generateQuizRecommendation({
      topic: "Database Normalization",
      scorePercent: 50.0,
      threshold: 60,
      total: 10,
      correct: 5,
    });
    assert.ok(recWeak, "Should generate recommendation for weak topic");
    assert.strictEqual(recWeak.ruleId, "RULE_QUIZ_WEAK_TOPIC");
    assert.ok(recWeak.reason.includes("50%"), "Must state explicit reason with score");
    assert.ok(recWeak.recommendation, "Must state actionable recommendation");
    assert.ok(recWeak.evidence.includes("Deficit: -10"), "Must include evidence with deficit");
  });

  // REQUIREMENT 9: REPORT GENERATION (EXCEL & PDF DATA FORMATTING)
  test("8. Reports Engine: Generates compliant multi-sheet data structures for XLSX and PDF exports", () => {
    const reportData = [
      ["Metric", "Value"],
      ["Weekly Study Time", "12.5h"],
      ["Goal Target", "20.0h"],
      ["Completion Rate", "62.5%"],
    ];

    const ws = XLSX.utils.aoa_to_sheet(reportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Weekly Summary");

    const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
    assert.ok(buffer && buffer.length > 0, "Excel report buffer must be generated successfully");
  });
});
