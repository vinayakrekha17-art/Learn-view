import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

import Task from "../src/models/Task.js";
import LearningResource from "../src/models/LearningResource.js";
import UserFeedback from "../src/models/UserFeedback.js";
import QuizAttempt from "../src/models/QuizAttempt.js";
import { QuizService } from "../src/services/quizService.js";
import { RecommendationService } from "../src/services/recommendationService.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "..", ".env") });

const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/student_assistant_ai";

test("=== STUDYSENSE UPGRADES & ENHANCED WORKFLOW TEST SUITE ===", async (t) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 3000 });
    }
  } catch (err) {
    console.warn("MongoDB connection warning in test:", err.message);
  }

  const testUserId = new mongoose.Types.ObjectId().toString();

  await t.test("1. Task Management: Create, Skip, Reschedule, and Unfinished Tracking", async () => {
    // Create Task
    const task = await Task.create({
      userId: testUserId,
      title: "Master DBMS Normalization",
      description: "Eliminate insertion and deletion anomalies in 3NF and BCNF.",
      subject: "DBMS",
      topic: "Normalization",
      plannedDurationMinutes: 45,
      dueDate: new Date(Date.now() - 24 * 60 * 60 * 1000), // yesterday (overdue)
      priority: "high",
      status: "Not Started",
    });

    assert.ok(task._id);
    assert.equal(task.status, "Not Started");

    // Reschedule Task
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    task.dueDate = tomorrow;
    task.rescheduledAt = new Date();
    await task.save();

    assert.ok(task.rescheduledAt);
    assert.equal(new Date(task.dueDate).getTime(), tomorrow.getTime());

    // Skip Task
    task.status = "Skipped";
    task.skipReason = "Prioritized Java Exam Preparation";
    await task.save();

    assert.equal(task.status, "Skipped");
    assert.equal(task.skipReason, "Prioritized Java Exam Preparation");

    // Clean up
    await Task.deleteMany({ userId: testUserId });
  });

  await t.test("2. Learning Resources: Verified Academic Catalog Filtering", async () => {
    // Seed verified resource
    const res = await LearningResource.create({
      title: "PostgreSQL 16 Official Concurrency & Isolation Guide",
      subject: "DBMS",
      topic: "Transactions",
      resourceType: "documentation",
      verifiedUrl: "https://www.postgresql.org/docs/current/transaction-iso.html",
      description: "Read committed, repeatable read, and serializable isolation levels explained.",
      isVerified: true,
      difficulty: "advanced",
      estimatedDurationMinutes: 30,
    });

    assert.ok(res._id);
    assert.equal(res.isVerified, true);
    assert.equal(res.subject, "DBMS");
    assert.equal(res.difficulty, "advanced");

    // Verify query matches
    const found = await LearningResource.find({
      subject: new RegExp("^DBMS$", "i"),
      difficulty: "advanced",
      isVerified: true,
    }).lean();

    assert.ok(found.length >= 1);
    assert.ok(found.some(r => r.title.includes("PostgreSQL")));

    // Clean up
    await LearningResource.deleteOne({ _id: res._id });
  });

  await t.test("3. Inaccuracy Reporting & Feedback Collection", async () => {
    const feedback = await UserFeedback.create({
      userId: testUserId,
      interactionType: "chat",
      isHelpful: false,
      reportedIncorrect: true,
      comment: "Model incorrectly conflated Method Overloading with Dynamic Dispatch",
      metadata: { topic: "Polymorphism", subject: "Java" },
    });

    assert.ok(feedback._id);
    assert.equal(feedback.reportedIncorrect, true);
    assert.equal(feedback.isHelpful, false);

    // Clean up
    await UserFeedback.deleteOne({ _id: feedback._id });
  });

  await t.test("4. Before-and-After Comparison & Delta Computation", async () => {
    const compTopic = "Test_Comparison_Topic_" + Date.now();

    // Baseline attempt: 20% (1/5)
    await QuizService.submitQuizAttempt(testUserId, {
      topic: compTopic,
      subject: "Java",
      answers: [
        { question: "Q1", selectedIndex: 0, correctIndex: 0 },
        { question: "Q2", selectedIndex: 1, correctIndex: 0 },
        { question: "Q3", selectedIndex: 1, correctIndex: 0 },
        { question: "Q4", selectedIndex: 1, correctIndex: 0 },
        { question: "Q5", selectedIndex: 1, correctIndex: 0 },
      ],
    });

    // Follow-up attempt: 100% (5/5)
    const followUp = await QuizService.submitQuizAttempt(testUserId, {
      topic: compTopic,
      subject: "Java",
      answers: [
        { question: "Q1", selectedIndex: 0, correctIndex: 0 },
        { question: "Q2", selectedIndex: 0, correctIndex: 0 },
        { question: "Q3", selectedIndex: 0, correctIndex: 0 },
        { question: "Q4", selectedIndex: 0, correctIndex: 0 },
        { question: "Q5", selectedIndex: 0, correctIndex: 0 },
      ],
    });

    assert.ok(followUp.comparison);
    assert.equal(followUp.comparison.hasComparison, true);
    assert.equal(followUp.comparison.baselineAttempt.accuracy, 20);
    assert.equal(followUp.comparison.followUpAttempt.accuracy, 100);
    assert.equal(followUp.comparison.deltaPercentagePoints, 80);
    assert.equal(followUp.comparison.improved, true);

    // Clean up
    await QuizAttempt.deleteMany({ userId: testUserId });
  });

  t.after(async () => {
    if (mongoose.connection.readyState === 1) {
      await mongoose.disconnect();
    }
  });
});
