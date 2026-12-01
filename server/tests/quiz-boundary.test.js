import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  DEFAULT_WEAK_TOPIC_THRESHOLD,
  verifyAndNormalizeQuizQuestions,
  scoreQuizAttempt,
  detectWeakTopics,
  generateQuizRecommendation,
  generateFallbackVerifiedQuiz,
} from "../src/lib/quizVerification.js";

import QuizAttempt from "../src/models/QuizAttempt.js";
import Recommendation from "../src/models/Recommendation.js";
import RevisionTask from "../src/models/RevisionTask.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "..", ".env") });

test("--- UNIT & BOUNDARY TESTS FOR QUIZ SYSTEM ---", async (t) => {

  await t.test("Boundary Condition 1: Exactly 0% score is flagged as weak with critical deficit", () => {
    const answers = [
      { question: "Q1", options: ["A", "B", "C", "D"], correctIndex: 0, selectedIndex: 1 },
      { question: "Q2", options: ["A", "B", "C", "D"], correctIndex: 2, selectedIndex: 3 },
      { question: "Q3", options: ["A", "B", "C", "D"], correctIndex: 1, selectedIndex: 0 },
      { question: "Q4", options: ["A", "B", "C", "D"], correctIndex: 3, selectedIndex: 2 },
      { question: "Q5", options: ["A", "B", "C", "D"], correctIndex: 0, selectedIndex: 3 },
    ];

    const result = scoreQuizAttempt({ answers, threshold: 60 });
    assert.equal(result.total, 5);
    assert.equal(result.correct, 0);
    assert.equal(result.scorePercent, 0.0);
    assert.equal(result.isWeak, true, "0% must strictly be flagged as weak");
    assert.equal(result.thresholdUsed, 60);
    assert.equal(result.missedQuestions.length, 5);

    const rec = generateQuizRecommendation({
      topic: "Calculus",
      scorePercent: result.scorePercent,
      threshold: result.thresholdUsed,
      total: result.total,
      correct: result.correct,
    });

    assert.equal(rec.ruleId, "RULE_QUIZ_CRITICAL_DEFICIT");
    assert.equal(rec.priority, "high");
    assert.match(rec.evidence, /Deficit: -60/);
    assert.ok(rec.reason.includes("severely below"));
  });

  await t.test("Boundary Condition 2: Just below threshold (59.9% / 59%) is flagged as weak", () => {
    // 59 out of 100 correct = 59.00%
    const answers = [];
    for (let i = 0; i < 100; i++) {
      answers.push({
        question: `Q${i}`,
        options: ["A", "B"],
        correctIndex: 0,
        selectedIndex: i < 59 ? 0 : 1,
      });
    }

    const result = scoreQuizAttempt({ answers, threshold: 60 });
    assert.equal(result.total, 100);
    assert.equal(result.correct, 59);
    assert.equal(result.scorePercent, 59.0);
    assert.equal(result.isWeak, true, "59% must strictly be flagged as weak under 60% threshold");

    const rec = generateQuizRecommendation({
      topic: "Organic Chemistry",
      scorePercent: result.scorePercent,
      threshold: 60,
      total: 100,
      correct: 59,
    });

    assert.equal(rec.ruleId, "RULE_QUIZ_WEAK_TOPIC");
    assert.equal(rec.priority, "medium");
    assert.match(rec.evidence, /Deficit: -1/);
  });

  await t.test("Boundary Condition 3: Exactly 60.0% boundary condition is NOT weak (threshold met)", () => {
    // 3 out of 5 correct = 60.00%
    const answers = [
      { question: "Q1", options: ["A", "B"], correctIndex: 0, selectedIndex: 0 },
      { question: "Q2", options: ["A", "B"], correctIndex: 0, selectedIndex: 0 },
      { question: "Q3", options: ["A", "B"], correctIndex: 0, selectedIndex: 0 },
      { question: "Q4", options: ["A", "B"], correctIndex: 0, selectedIndex: 1 },
      { question: "Q5", options: ["A", "B"], correctIndex: 0, selectedIndex: 1 },
    ];

    const result = scoreQuizAttempt({ answers, threshold: 60 });
    assert.equal(result.total, 5);
    assert.equal(result.correct, 3);
    assert.equal(result.scorePercent, 60.0);
    assert.equal(result.isWeak, false, "Exactly 60.0% meets threshold, must NOT be weak");

    const rec = generateQuizRecommendation({
      topic: "Algorithms",
      scorePercent: result.scorePercent,
      threshold: 60,
      total: 5,
      correct: 3,
    });

    assert.equal(rec.ruleId, "RULE_QUIZ_BORDERLINE_MASTERY");
    assert.equal(rec.priority, "low");
    assert.match(rec.evidence, /Surplus: \+0/);
    assert.ok(rec.reason.includes("met the 60% threshold"));
  });

  await t.test("Boundary Condition 4: Just above threshold (60.01% / 61%) is NOT weak", () => {
    // 61 out of 100 correct = 61.00%
    const answers = [];
    for (let i = 0; i < 100; i++) {
      answers.push({
        question: `Q${i}`,
        options: ["A", "B"],
        correctIndex: 0,
        selectedIndex: i < 61 ? 0 : 1,
      });
    }

    const result = scoreQuizAttempt({ answers, threshold: 60 });
    assert.equal(result.scorePercent, 61.0);
    assert.equal(result.isWeak, false, "61% must NOT be weak under 60% threshold");
  });

  await t.test("Boundary Condition 5: Exactly 100% score indicates mastery", () => {
    const answers = [
      { question: "Q1", options: ["A", "B"], correctIndex: 0, selectedIndex: 0 },
      { question: "Q2", options: ["A", "B"], correctIndex: 1, selectedIndex: 1 },
      { question: "Q3", options: ["A", "B"], correctIndex: 0, selectedIndex: 0 },
    ];

    const result = scoreQuizAttempt({ answers, threshold: 60 });
    assert.equal(result.total, 3);
    assert.equal(result.correct, 3);
    assert.equal(result.scorePercent, 100.0);
    assert.equal(result.isWeak, false);
    assert.equal(result.missedQuestions.length, 0);

    const rec = generateQuizRecommendation({
      topic: "Linear Algebra",
      scorePercent: result.scorePercent,
      threshold: 60,
      total: 3,
      correct: 3,
    });

    assert.equal(rec.ruleId, "RULE_QUIZ_MASTERY_REINFORCEMENT");
    assert.ok(rec.recommendation.includes("Mastery achieved"));
  });

  await t.test("Boundary Condition 6: Configurable threshold overrides (e.g. 75% and 50%)", () => {
    const answers70 = [];
    for (let i = 0; i < 10; i++) {
      answers70.push({
        question: `Q${i}`,
        options: ["A", "B"],
        correctIndex: 0,
        selectedIndex: i < 7 ? 0 : 1, // 70%
      });
    }

    // At threshold = 75%, 70% IS weak
    const resultAt75 = scoreQuizAttempt({ answers: answers70, threshold: 75 });
    assert.equal(resultAt75.scorePercent, 70.0);
    assert.equal(resultAt75.isWeak, true, "70% must be weak when threshold is 75%");

    // At threshold = 50%, 70% is NOT weak
    const resultAt50 = scoreQuizAttempt({ answers: answers70, threshold: 50 });
    assert.equal(resultAt50.isWeak, false, "70% must NOT be weak when threshold is 50%");

    // Exactly at custom threshold 50%
    const answers50 = [
      { question: "Q1", options: ["A", "B"], correctIndex: 0, selectedIndex: 0 },
      { question: "Q2", options: ["A", "B"], correctIndex: 0, selectedIndex: 1 },
    ];
    const resultExact50 = scoreQuizAttempt({ answers: answers50, threshold: 50 });
    assert.equal(resultExact50.scorePercent, 50.0);
    assert.equal(resultExact50.isWeak, false, "50% must NOT be weak when threshold is 50%");
  });

  await t.test("Boundary Condition 7: Threshold sanitization clamps negative, NaN, and >100 values", () => {
    const dummyAnswers = [{ question: "Q1", options: ["A", "B"], correctIndex: 0, selectedIndex: 0 }];

    const resNaN = scoreQuizAttempt({ answers: dummyAnswers, threshold: "invalid" });
    assert.equal(resNaN.thresholdUsed, DEFAULT_WEAK_TOPIC_THRESHOLD);

    const resNeg = scoreQuizAttempt({ answers: dummyAnswers, threshold: -50 });
    assert.equal(resNeg.thresholdUsed, 1);

    const resHigh = scoreQuizAttempt({ answers: dummyAnswers, threshold: 999 });
    assert.equal(resHigh.thresholdUsed, 100);
  });

  await t.test("Weak-Topic Detection aggregates historical attempts and sorts by largest deficit", () => {
    const attempts = [
      // Topic 1: Thermodynamics (Weak: 20% and 40% -> avg 30%)
      { topic: "Thermodynamics", total: 5, correct: 1, scorePercent: 20 },
      { topic: "Thermodynamics", total: 5, correct: 2, scorePercent: 40 },
      // Topic 2: Electromagnetism (Boundary: 60% -> avg 60%)
      { topic: "Electromagnetism", total: 5, correct: 3, scorePercent: 60 },
      // Topic 3: Quantum Mechanics (Mastered: 80% and 100% -> avg 90%)
      { topic: "Quantum Mechanics", total: 5, correct: 4, scorePercent: 80 },
      { topic: "Quantum Mechanics", total: 5, correct: 5, scorePercent: 100 },
      // Topic 4: Classical Mechanics (Mild weak: 50% -> avg 50%)
      { topic: "Classical Mechanics", total: 10, correct: 5, scorePercent: 50 },
    ];

    const analysis = detectWeakTopics(attempts, { threshold: 60 });
    assert.equal(analysis.totalTopics, 4);
    assert.equal(analysis.weakTopicsCount, 2, "Thermodynamics and Classical Mechanics must be weak");

    // Weak topics must come first, sorted by highest deficit
    assert.equal(analysis.topics[0].topic, "Thermodynamics");
    assert.equal(analysis.topics[0].isWeak, true);
    assert.equal(analysis.topics[0].deficit, 30.0); // 60 - 30 = 30

    assert.equal(analysis.topics[1].topic, "Classical Mechanics");
    assert.equal(analysis.topics[1].isWeak, true);
    assert.equal(analysis.topics[1].deficit, 10.0); // 60 - 50 = 10

    // Electromagnetism is exactly at boundary (60%), must be non-weak
    const em = analysis.topics.find((t) => t.topic === "Electromagnetism");
    assert.ok(em);
    assert.equal(em.isWeak, false, "60% topic is not weak");
    assert.equal(em.status, "borderline");

    // Quantum Mechanics is mastered (90%)
    const qm = analysis.topics.find((t) => t.topic === "Quantum Mechanics");
    assert.ok(qm);
    assert.equal(qm.isWeak, false);
    assert.equal(qm.status, "mastered");
  });

  await t.test("Quiz Verification: Normalizes questions, removes duplicate options, and auto-generates explanations", () => {
    const raw = [
      {
        question: "  What is Newton's Second Law?  ",
        options: ["F = ma", "F = ma", "F = m/a", "F = v/t"], // Notice duplicate option!
        correctIndex: 0,
        // explanation omitted intentionally
      },
    ];

    const verified = verifyAndNormalizeQuizQuestions(raw, "Physics");
    assert.equal(verified.length, 1);
    assert.equal(verified[0].question, "What is Newton's Second Law?");
    assert.equal(verified[0].options.length, 3, "Duplicates must be removed");
    assert.equal(verified[0].correctIndex, 0);
    assert.ok(verified[0].explanation.length > 0, "Explanation must be auto-generated when omitted");
  });

  await t.test("Quiz Verification: Rejects invalid payloads", () => {
    assert.throws(() => verifyAndNormalizeQuizQuestions([]), /non-empty array/);
    assert.throws(() => verifyAndNormalizeQuizQuestions([{ question: "" }]), /empty question text/);
    assert.throws(() => verifyAndNormalizeQuizQuestions([{ question: "Q", options: ["Single"] }]), /at least 2 distinct options/);
  });

  await t.test("Verified Fallback Quiz generator produces correct schemas with explanations", () => {
    const quiz = generateFallbackVerifiedQuiz("Computer Science", 3);
    assert.equal(quiz.length, 3);
    for (const q of quiz) {
      assert.ok(q.question.length > 5);
      assert.equal(q.options.length, 4);
      assert.ok(q.correctIndex >= 0 && q.correctIndex < 4);
      assert.ok(q.explanation.length > 10, "Fallback questions must have detailed explanations");
    }
  });
});

test("--- MONGODB PERSISTENCE VERIFICATION FOR ATTEMPTS & RECOMMENDATIONS ---", async (t) => {
  const mongoUri = process.env.MONGODB_URI?.trim() || "mongodb://127.0.0.1:27017/student-assistant-ai";

  let connected = false;
  try {
    if (mongoose.connection.readyState !== 1) {
      await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 3000 });
    }
    connected = mongoose.connection.readyState === 1;
  } catch (err) {
    console.warn("MongoDB test connection warning:", err.message);
  }

  if (!connected) {
    console.log("MongoDB not running, skipping database persistence integration test.");
    return;
  }

  const testUserId = `test_user_${Date.now()}`;
  const testTopic = `Thermodynamics_${Date.now()}`;

  await t.test("Persists QuizAttempt, Recommendation, and RevisionTask in MongoDB", async () => {
    // 1. Create QuizAttempt in MongoDB
    const attempt = await QuizAttempt.create({
      userId: testUserId,
      topic: testTopic,
      total: 5,
      correct: 2,
      scorePercent: 40.0,
      isWeak: true,
      thresholdUsed: 60,
      durationSec: 110,
      answers: [
        {
          question: "What is entropy?",
          options: ["Measure of disorder", "Temperature", "Pressure", "Mass"],
          correctIndex: 0,
          selectedIndex: 1,
          isCorrect: false,
          explanation: "Entropy is a measure of molecular disorder or randomness in a closed system.",
        },
        {
          question: "State the First Law of Thermodynamics.",
          options: ["Energy conservation", "Absolute zero", "Entropy increases", "None"],
          correctIndex: 0,
          selectedIndex: 0,
          isCorrect: true,
          explanation: "Energy cannot be created or destroyed, only transformed.",
        },
      ],
    });

    assert.ok(attempt._id, "Attempt should have MongoDB _id");
    assert.equal(attempt.scorePercent, 40.0);
    assert.equal(attempt.isWeak, true);
    assert.equal(attempt.answers.length, 2);
    assert.equal(attempt.answers[0].isCorrect, false);
    assert.equal(attempt.answers[0].explanation, "Entropy is a measure of molecular disorder or randomness in a closed system.");

    // 2. Create Recommendation in MongoDB
    const recData = generateQuizRecommendation({
      topic: testTopic,
      scorePercent: attempt.scorePercent,
      threshold: 60,
      total: 5,
      correct: 2,
    });
    recData.userId = testUserId;
    recData.quizAttemptId = attempt._id;

    const recommendation = await Recommendation.create(recData);
    assert.ok(recommendation._id, "Recommendation should have MongoDB _id");
    assert.equal(recommendation.topic, testTopic);
    assert.equal(recommendation.priority, "high");
    assert.equal(recommendation.ruleId, "RULE_QUIZ_CRITICAL_DEFICIT");

    // 3. Create RevisionTask in MongoDB
    const revisionTask = await RevisionTask.create({
      userId: testUserId,
      topic: testTopic,
      title: `Revision: ${testTopic} Review`,
      description: "Review missed concepts on entropy and thermodynamic laws.",
      estimatedMinutes: 45,
      status: "pending",
      sourceAttemptId: attempt._id,
      recommendationId: recommendation._id,
      missedConcepts: ["What is entropy?"],
    });

    assert.ok(revisionTask._id, "RevisionTask should have MongoDB _id");
    assert.equal(revisionTask.status, "pending");
    assert.equal(revisionTask.missedConcepts[0], "What is entropy?");

    // 4. Link IDs
    attempt.recommendationId = recommendation._id;
    attempt.revisionTaskId = revisionTask._id;
    await attempt.save();

    recommendation.revisionTaskId = revisionTask._id;
    await recommendation.save();

    // 5. Query back and verify persistence
    const loadedAttempt = await QuizAttempt.findById(attempt._id);
    assert.ok(loadedAttempt);
    assert.equal(String(loadedAttempt.recommendationId), String(recommendation._id));
    assert.equal(String(loadedAttempt.revisionTaskId), String(revisionTask._id));
    assert.equal(loadedAttempt.answers[0].explanation, "Entropy is a measure of molecular disorder or randomness in a closed system.");

    const loadedRec = await Recommendation.findById(recommendation._id);
    assert.ok(loadedRec);
    assert.equal(loadedRec.ruleName, "Critical Topic Deficit");

    const loadedTask = await RevisionTask.findById(revisionTask._id);
    assert.ok(loadedTask);
    assert.equal(loadedTask.title, `Revision: ${testTopic} Review`);

    // Clean up test documents
    await QuizAttempt.deleteMany({ userId: testUserId });
    await Recommendation.deleteMany({ userId: testUserId });
    await RevisionTask.deleteMany({ userId: testUserId });
  });

  // Close connection cleanly
  await mongoose.connection.close();
});
