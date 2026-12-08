import { test, describe } from "node:test";
import assert from "node:assert/strict";
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  NOTES_SYSTEM_POLICY,
  analyzeTopicRequest,
  buildNotesPrompt,
  validateAndRefineGeneratedNotes,
} from "../src/lib/notesPromptEngine.js";
import { completeAI } from "../src/lib/ai.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "..", ".env") });

describe("AI NOTES TOPIC RELEVANCE, DEPTH CONTROL & VALIDATION", () => {
  test("1. Classifies topic categories and complexity without rigid forced template", () => {
    const defQuery = analyzeTopicRequest("What is AI?", "Artificial Intelligence & ML");
    assert.strictEqual(defQuery.category, "definition");
    assert.strictEqual(defQuery.complexity, "simple");
    assert.strictEqual(defQuery.isDefinitionQuery, true);

    const algoQuery = analyzeTopicRequest("QuickSort Algorithm", "Data Structures & Algorithms");
    assert.strictEqual(algoQuery.category, "algorithm");

    const dbmsQuery = analyzeTopicRequest("Database Normalization (1NF to BCNF)", "Database Management (DBMS)");
    assert.strictEqual(dbmsQuery.category, "dbms");

    const netQuery = analyzeTopicRequest("TCP/IP vs OSI Architecture", "Computer Networks");
    assert.strictEqual(netQuery.category, "networking");
    assert.strictEqual(netQuery.complexity, "complex");
  });

  test("2. Builds prompt with strict topic-scope policy, difficulty depth boundary, and reference honesty", () => {
    const spec = buildNotesPrompt({
      topic: "What is AI?",
      subject: "Artificial Intelligence & ML",
      difficulty: "advanced",
      referenceContext: [],
    });

    assert.ok(NOTES_SYSTEM_POLICY.includes("The selected difficulty level controls explanation depth, not topic scope."));
    assert.strictEqual(spec.system, NOTES_SYSTEM_POLICY);
    assert.ok(spec.user.includes('Student Search Query (Primary Scope): "What is AI?"'));
    assert.ok(spec.user.includes("INTERNAL TOPIC-RELEVANCE FILTER"));
    assert.ok(spec.user.includes("Stochastic Gradient Descent"));
    assert.ok(spec.user.includes("Do NOT claim that external sources or textbooks were compared"));
    assert.strictEqual(spec.maxOutputTokens, 2048);
    assert.strictEqual(spec.temperature, 0.25);
  });

  test("3. Validator prunes leaked checklists, duplicate sections, and unrequested ML math drift from intro queries", () => {
    const bloatedRaw = `Here are the internal validation steps: I checked the scope.

# What is AI?

## Meaning & Definition
Artificial Intelligence (AI) is the branch of computer science focused on building systems capable of performing tasks that typically require human intelligence.

## Stochastic Gradient Descent & Loss Function Formulation
In optimization landscapes, theta_{t+1} = theta_t - eta * grad L(theta)...

## Curse of Dimensionality
High-dimensional spaces become sparse...

## Key Characteristics
- Learning from experience
- Reasoning and problem solving

## Key Characteristics
- Learning from experience
- Reasoning and problem solving

## Internal Topic-Relevance Validation Step
All checks passed.

## Summary
Artificial Intelligence (AI) is the branch of computer science focused on building systems capable of performing tasks that typically require human intelligence.

Compared with external reference materials, this is complete.`;

    const refined = validateAndRefineGeneratedNotes(bloatedRaw, {
      topic: "What is AI?",
      hasRefs: false,
    });

    assert.ok(refined.includes("# What is AI?"));
    assert.ok(refined.includes("## Meaning & Definition"));
    assert.ok(refined.includes("## Key Characteristics"));
    assert.ok(!refined.includes("Stochastic Gradient Descent"));
    assert.ok(!refined.includes("Curse of Dimensionality"));
    assert.ok(!refined.includes("Internal Topic-Relevance Validation Step"));
    assert.ok(!refined.includes("Here are the internal validation steps"));
    assert.ok(!refined.includes("Compared with external reference materials"));
  });

  test("4. Validator PRESERVES Gradient Descent when the student actually searches for Gradient Descent", () => {
    const directTopicRaw = `# What is Stochastic Gradient Descent?

## Definition
Stochastic Gradient Descent (SGD) is an iterative optimization algorithm used to minimize a loss function using randomly sampled mini-batches or single examples.

## Loss Function Formulation
SGD updates parameters along the negative gradient of the sample loss.`;

    const refined = validateAndRefineGeneratedNotes(directTopicRaw, {
      topic: "What is Stochastic Gradient Descent?",
      hasRefs: false,
    });

    assert.ok(refined.includes("Stochastic Gradient Descent (SGD) is an iterative optimization algorithm"));
  });

  test("5. Live Gemini API test for 'What is AI?' (Advanced) verifies relevance and zero drift", async (t) => {
    if (!process.env.GEMINI_API_KEY) {
      t.skip("GEMINI_API_KEY not configured");
      return;
    }

    const promptSpec = buildNotesPrompt({
      topic: "What is AI?",
      subject: "Artificial Intelligence & ML",
      difficulty: "advanced",
      referenceContext: [],
    });

    const rawText = await completeAI({
      system: promptSpec.system,
      user: promptSpec.user,
      temperature: promptSpec.temperature,
      maxOutputTokens: promptSpec.maxOutputTokens,
    });

    const refined = validateAndRefineGeneratedNotes(rawText, {
      topic: "What is AI?",
      hasRefs: false,
    });

    assert.ok(refined.length > 200, "Generated notes should be substantial and helpful");
    assert.ok(/artificial intelligence/i.test(refined), "Must explain Artificial Intelligence");

    const lower = refined.toLowerCase();
    assert.ok(!lower.includes("stochastic gradient descent"), "Should NOT drift into Stochastic Gradient Descent");
    assert.ok(!lower.includes("curse of dimensionality"), "Should NOT drift into Curse of Dimensionality");
    assert.ok(!lower.includes("hypothesis space"), "Should NOT drift into Hypothesis Space");
    assert.ok(!lower.includes("loss function formulation"), "Should NOT drift into Loss Function Formulation");
    assert.ok(!lower.includes("optimization landscape"), "Should NOT drift into Optimization Landscapes");
  });
});
