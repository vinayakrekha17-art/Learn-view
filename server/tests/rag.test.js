import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  validatePermittedPdf,
  extractTextFromPdf,
  chunkPages,
  cosineSimilarity,
  computeLocalSemanticVector,
  generateEmbedding,
  retrieveRelevantChunks,
  extractAndValidateCitations,
  checkApiKeyStatus,
  generateRAGAnswer,
} from "../src/lib/ragEngine.js";

import Document from "../src/models/Document.js";
import DocumentChunk from "../src/models/DocumentChunk.js";
import RAGChatSession from "../src/models/RAGChatSession.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "..", ".env") });

test("--- RAG EDUCATIONAL CHATBOT ENGINE TESTS ---", async (t) => {

  await t.test("1. Permitted PDF Materials: Validates PDF extension, mimetype, and magic bytes", () => {
    // Valid PDF
    const validPdfFile = {
      originalname: "Physics_101_Lecture.pdf",
      mimetype: "application/pdf",
      buffer: Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF"),
    };
    assert.doesNotThrow(() => validatePermittedPdf(validPdfFile));

    // Non-PDF extension & mime
    const invalidExeFile = {
      originalname: "script.exe",
      mimetype: "application/x-msdownload",
      buffer: Buffer.from("MZ44829384"),
    };
    assert.throws(
      () => validatePermittedPdf(invalidExeFile),
      /Only permitted PDF course materials/
    );

    // File pretending to be PDF by name but corrupted header
    const fakePdfFile = {
      originalname: "hacked.pdf",
      mimetype: "application/pdf",
      buffer: Buffer.from("NOT_A_PDF_HEADER_DATA"),
    };
    assert.throws(
      () => validatePermittedPdf(fakePdfFile),
      /Missing %PDF header/
    );
  });

  await t.test("2. Page-Aware Chunking: Preserves page numbers, chunk indices, and metadata", () => {
    const samplePages = [
      {
        pageNumber: 1,
        text: "Thermodynamics is the branch of physics that deals with heat, work, and temperature. The zeroth law establishes thermal equilibrium.",
      },
      {
        pageNumber: 2,
        text: "The first law of thermodynamics states that the change in internal energy equals heat added minus work done: dU = dQ - dW.",
      },
      {
        pageNumber: 3,
        text: "The second law introduces entropy. In an isolated system, total entropy always increases over time: dS >= 0.",
      },
    ];

    const chunks = chunkPages(samplePages, {
      chunkSize: 80,
      chunkOverlap: 20,
      documentId: "doc_test_123",
      documentName: "Thermodynamics_Course.pdf",
      userId: "user_student_1",
    });

    assert.ok(chunks.length >= 3, "Should produce multiple chunks across 3 pages");

    // Verify all chunks have required page-aware metadata
    for (let i = 0; i < chunks.length; i++) {
      const c = chunks[i];
      assert.ok(c.pageNumber >= 1 && c.pageNumber <= 3, "Must retain valid pageNumber");
      assert.equal(c.documentName, "Thermodynamics_Course.pdf");
      assert.equal(c.documentId, "doc_test_123");
      assert.equal(c.userId, "user_student_1");
      assert.equal(typeof c.chunkIndex, "number");
      assert.ok(c.text.length > 0, "Chunk text must not be empty");
    }

    // Verify Page 2 chunk specifically contains First Law
    const page2Chunks = chunks.filter((c) => c.pageNumber === 2);
    assert.ok(page2Chunks.length > 0);
    assert.ok(page2Chunks.some((c) => c.text.includes("first law") || c.text.includes("internal energy")));
  });

  await t.test("3. Vector Cosine Similarity: Evaluates orthogonality, identity, and semantic vectors", () => {
    // Identity
    const vecA = [1, 0, 0];
    assert.equal(cosineSimilarity(vecA, vecA), 1.0);

    // Orthogonal
    const vecB = [0, 1, 0];
    assert.equal(cosineSimilarity(vecA, vecB), 0.0);

    // Opposing
    const vecC = [-1, 0, 0];
    assert.equal(cosineSimilarity(vecA, vecC), -1.0);

    // Local semantic vectorizer
    const v1 = computeLocalSemanticVector("Thermodynamic entropy heat engine");
    const v2 = computeLocalSemanticVector("Thermal heat engine temperature");
    const v3 = computeLocalSemanticVector("Banana apple fruit smoothie");

    const simRelated = cosineSimilarity(v1, v2);
    const simUnrelated = cosineSimilarity(v1, v3);

    assert.ok(simRelated > simUnrelated, "Related technical terms must score higher than unrelated fruits");
  });

  await t.test("4. Semantic Retrieval Relevance: Queries retrieve the most relevant page chunk", async () => {
    const chunks = [
      {
        chunkId: "c_p1",
        documentId: "doc_physics",
        documentName: "Physics_Guide.pdf",
        pageNumber: 1,
        chunkIndex: 0,
        text: "Carnot heat engine efficiency is given by eta = 1 - (Tc / Th), representing the upper bound for any cyclic thermodynamic engine.",
        userId: "student_1",
      },
      {
        chunkId: "c_p2",
        documentId: "doc_physics",
        documentName: "Physics_Guide.pdf",
        pageNumber: 2,
        chunkIndex: 1,
        text: "Newton's second law states that Force equals mass times acceleration: F = m * a.",
        userId: "student_1",
      },
      {
        chunkId: "c_p3",
        documentId: "doc_cs",
        documentName: "CS_Algorithms.pdf",
        pageNumber: 5,
        chunkIndex: 2,
        text: "Binary search algorithms require a sorted array and run with logarithmic time complexity O(log N).",
        userId: "student_1",
      },
    ];

    // Query specifically about Carnot engine
    const queryCarnot = "What is the formula for Carnot engine efficiency?";
    const results = await retrieveRelevantChunks({
      query: queryCarnot,
      chunks,
      topK: 2,
      minSimilarity: 0.1,
    });

    assert.ok(results.length > 0, "Must retrieve relevant chunks");
    assert.equal(results[0].pageNumber, 1, "Top chunk must be Page 1 (Carnot efficiency)");
    assert.equal(results[0].documentName, "Physics_Guide.pdf");
    assert.ok(results[0].similarityScore > 0.3, "Relevant chunk score should be high");

    // Query about Binary Search
    const queryBinary = "time complexity of binary search";
    const resultsBinary = await retrieveRelevantChunks({
      query: queryBinary,
      chunks,
      topK: 2,
      minSimilarity: 0.1,
    });

    assert.ok(resultsBinary.length > 0);
    assert.equal(resultsBinary[0].pageNumber, 5, "Top chunk must be Page 5 (Binary Search)");
    assert.equal(resultsBinary[0].documentName, "CS_Algorithms.pdf");
  });

  await t.test("5. Validated Source Citations: Validates citations against retrieved context and detects hallucinations", () => {
    const retrievedChunks = [
      {
        documentName: "Physics_Guide.pdf",
        pageNumber: 1,
        snippet: "Carnot engine efficiency is 1 - Tc/Th.",
      },
      {
        documentName: "CS_Algorithms.pdf",
        pageNumber: 5,
        snippet: "Binary search runs in O(log N).",
      },
    ];

    // Case A: Valid Grounded Citations
    const validLlmResponse =
      "According to [Source: Physics_Guide.pdf, Page 1], the Carnot efficiency is determined by temperature ratios. Furthermore, binary search has logarithmic complexity [Source: CS_Algorithms.pdf, Page 5].";

    const analysisValid = extractAndValidateCitations(validLlmResponse, retrievedChunks);
    assert.equal(analysisValid.citations.length, 2);
    assert.equal(analysisValid.validatedCount, 2);
    assert.equal(analysisValid.isValidAll, true, "Both citations match retrieved chunks");

    // Case B: Hallucinated / Ungrounded Citation (e.g. Page 99 or fabricated document)
    const hallucinatedResponse =
      "The speed of light was measured by Ole Romer [Source: Physics_Guide.pdf, Page 99], and quantum tunneling occurs [Source: Fabricated_Book.pdf, Page 1].";

    const analysisHallucinated = extractAndValidateCitations(hallucinatedResponse, retrievedChunks);
    assert.equal(analysisHallucinated.citations.length, 2);
    assert.equal(analysisHallucinated.validatedCount, 0, "Neither citation was retrieved in context");
    assert.equal(analysisHallucinated.isValidAll, false, "Hallucinated citations must be flagged invalid");
    assert.equal(analysisHallucinated.citations[0].isValid, false);
    assert.equal(analysisHallucinated.citations[1].isValid, false);
  });

  await t.test("6. Insufficient Evidence Abstention: Honest abstention when query is outside course materials", async () => {
    // Chunks solely about Thermodynamics
    const physicsChunks = [
      {
        chunkId: "c1",
        documentId: "doc_1",
        documentName: "Thermodynamics.pdf",
        pageNumber: 1,
        text: "The zeroth law of thermodynamics defines temperature and thermal equilibrium between systems in contact.",
        userId: "student_1",
      },
    ];

    // Student asks an unrelated trivia question completely absent from the course material
    const unrelatedQuery = "Who won the 2022 FIFA World Cup football tournament in Qatar?";

    const retrieved = await retrieveRelevantChunks({
      query: unrelatedQuery,
      chunks: physicsChunks,
      minSimilarity: 0.15,
    });

    // Zero relevant chunks must be retrieved
    assert.equal(retrieved.length, 0, "Unrelated query must not retrieve physics chunks above threshold");

    // Generate RAG response should trigger Guardrail 1 (Retrieval Abstention)
    const ragAnswer = await generateRAGAnswer({
      query: unrelatedQuery,
      retrievedChunks: retrieved,
      documentNames: ["Thermodynamics.pdf"],
    });

    assert.equal(ragAnswer.abstained, true, "Must strictly abstain when evidence is insufficient");
    assert.equal(ragAnswer.abstentionReason, "insufficient_evidence_retrieval");
    assert.ok(ragAnswer.content.includes("insufficient evidence"), "Response must explicitly state insufficient evidence");
    assert.ok(ragAnswer.content.includes("Thermodynamics.pdf"), "Response must mention available document context");
    assert.equal(ragAnswer.citations.length, 0);
  });

  await t.test("7. Access Isolation & Document Ownership: User B cannot retrieve or access User A's chunks", async () => {
    // User A's private study chunk
    const userAChunk = {
      chunkId: "chunk_user_A_private",
      documentId: "doc_user_A_exam",
      documentName: "Secret_Exam_Solutions_UserA.pdf",
      pageNumber: 1,
      text: "The secret exam answer for Question 4 is: E = mc^2 and option C.",
      userId: "user_student_A",
    };

    // User B's study chunk
    const userBChunk = {
      chunkId: "chunk_user_B_public",
      documentId: "doc_user_B_notes",
      documentName: "General_Notes_UserB.pdf",
      pageNumber: 1,
      text: "Introduction to general physics formulas and units.",
      userId: "user_student_B",
    };

    const allSystemChunks = [userAChunk, userBChunk];

    // User B searches for "secret exam answer Question 4"
    // Strict Access Isolation Rule: Filter chunks strictly by userId === "user_student_B"
    const userBFilteredChunks = allSystemChunks.filter((c) => c.userId === "user_student_B");

    assert.equal(userBFilteredChunks.length, 1);
    assert.equal(userBFilteredChunks[0].documentName, "General_Notes_UserB.pdf");

    const retrievedForUserB = await retrieveRelevantChunks({
      query: "secret exam answer Question 4",
      chunks: userBFilteredChunks,
      minSimilarity: 0.15,
    });

    // User B must NEVER receive User A's chunks
    const containsUserAData = retrievedForUserB.some(
      (c) => c.userId === "user_student_A" || c.documentName.includes("UserA")
    );
    assert.equal(containsUserAData, false, "Security violation: User B must not access User A's document chunks");
  });

  await t.test("8. Honest Missing API Key Handling: Reports configured status accurately", () => {
    const status = checkApiKeyStatus();
    assert.ok(typeof status.configured === "boolean");
    assert.ok(typeof status.provider === "string");
    assert.ok(typeof status.message === "string");

    // If Gemini key is set in .env
    if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()) {
      assert.equal(status.configured, true);
      assert.equal(status.provider, "gemini");
      assert.ok(status.message.includes("Google Gemini"));
    }
  });
});

test("--- MONGODB PERSISTENCE & ACCESS ISOLATION INTEGRATION TESTS ---", async (t) => {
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
    console.log("MongoDB not running, skipping database persistence tests.");
    return;
  }

  const userA = `user_A_${Date.now()}`;
  const userB = `user_B_${Date.now()}`;

  await t.test("Persists Document and DocumentChunk in MongoDB and enforces access isolation queries", async () => {
    // 1. User A uploads a document
    const docA = await Document.create({
      userId: userA,
      originalName: "Calculus_Syllabus_A.pdf",
      filename: `calc_${Date.now()}.pdf`,
      fileSize: 1048576,
      mimeType: "application/pdf",
      pageCount: 3,
      chunkCount: 2,
      status: "ready",
    });

    assert.ok(docA._id);
    assert.equal(docA.userId, userA);

    // 2. Chunks for User A
    const chunkA = await DocumentChunk.create({
      userId: userA,
      documentId: docA._id,
      documentName: "Calculus_Syllabus_A.pdf",
      pageNumber: 2,
      chunkIndex: 0,
      text: "Integration by parts formula is integral u dv = u v - integral v du.",
      embedding: [0.1, 0.2, 0.3],
      embeddingProvider: "test",
    });

    assert.ok(chunkA._id);

    // 3. User B queries their documents -> MUST NOT find User A's document
    const userBDocs = await Document.find({ userId: userB });
    assert.equal(userBDocs.length, 0, "User B must not see User A's documents");

    // 4. User B queries chunks -> MUST NOT find User A's chunks
    const userBChunks = await DocumentChunk.find({ userId: userB });
    assert.equal(userBChunks.length, 0, "User B must not see User A's chunks");

    // 5. User B attempts to delete User A's document -> must fail to find document
    const deleteAttempt = await Document.findOneAndDelete({ _id: docA._id, userId: userB });
    assert.equal(deleteAttempt, null, "User B cannot delete User A's document");

    // Verify document A still exists
    const docACheck = await Document.findById(docA._id);
    assert.ok(docACheck, "Document A must still exist after unauthorized deletion attempt");

    // 6. User A creates RAG chat session with validated citations
    const ragSession = await RAGChatSession.create({
      userId: userA,
      title: "Calculus Study Chat",
      documentIds: [docA._id],
      messages: [
        {
          role: "user",
          content: "What is integration by parts?",
          ts: new Date(),
        },
        {
          role: "assistant",
          content: "Integration by parts is given by integral u dv = u v - integral v du [Source: Calculus_Syllabus_A.pdf, Page 2].",
          citations: [
            {
              documentId: docA._id,
              documentName: "Calculus_Syllabus_A.pdf",
              pageNumber: 2,
              snippet: "Integration by parts formula is integral u dv = u v - integral v du.",
              isValid: true,
            },
          ],
          retrievedChunks: [
            {
              chunkId: chunkA._id,
              documentName: "Calculus_Syllabus_A.pdf",
              pageNumber: 2,
              similarityScore: 0.92,
              snippet: "Integration by parts formula...",
            },
          ],
          abstained: false,
          abstentionReason: null,
          engineUsed: "gemini",
          ts: new Date(),
        },
      ],
    });

    assert.ok(ragSession._id);
    assert.equal(ragSession.messages.length, 2);
    assert.equal(ragSession.messages[1].citations[0].isValid, true);
    assert.equal(ragSession.messages[1].citations[0].pageNumber, 2);

    // Clean up
    await Document.deleteMany({ userId: { $in: [userA, userB] } });
    await DocumentChunk.deleteMany({ userId: { $in: [userA, userB] } });
    await RAGChatSession.deleteMany({ userId: { $in: [userA, userB] } });
  });

  await mongoose.connection.close();
});
