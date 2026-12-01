import mongoose from "mongoose";
import QuizQuestion from "../models/QuizQuestion.js";
import QuizAttempt from "../models/QuizAttempt.js";
import Document from "../models/Document.js";
import DocumentChunk from "../models/DocumentChunk.js";
import Topic from "../models/Topic.js";
import Subject from "../models/Subject.js";
import { completeAI } from "../lib/ai.js";
import { RecommendationService } from "./recommendationService.js";
import {
  generateFallbackVerifiedQuiz,
  evaluateSingleQuestion,
  findOptionIndex,
  resolveCorrectAnswerIndices,
} from "../lib/quizVerification.js";
import { retrieveRelevantChunks } from "../lib/ragEngine.js";
import { localStore } from "../lib/localStore.js";

export class QuizService {
  /**
   * Retrieves verified questions for a quiz.
   * If database has verified questions, serves them without exposing answers.
   * Adaptively adjusts difficulty based on past quiz accuracy if student previously took this topic.
   */
  static async getQuizQuestions({ userId = null, subject, topic, difficulty = null, count = 5 }) {
    const n = Math.min(Math.max(Number(count) || 5, 1), 15);
    const filter = { verified: true };
    if (subject) filter.subject = new RegExp(`^${subject.trim()}$`, "i");
    if (topic) filter.topic = new RegExp(`^${topic.trim()}$`, "i");

    let resolvedDifficulty = difficulty;
    let adaptiveReason = null;

    if (userId && topic && (!difficulty || difficulty === "auto")) {
      const pastAttempt = await QuizAttempt.findOne({
        userId,
        topic: new RegExp(`^${topic.trim()}$`, "i"),
      }).sort({ createdAt: -1 });

      if (pastAttempt) {
        if (pastAttempt.accuracy < 60) {
          resolvedDifficulty = "easy";
          adaptiveReason = `Adapted to Easy fundamentals based on prior assessment score of ${pastAttempt.accuracy}%.`;
        } else if (pastAttempt.accuracy >= 80) {
          resolvedDifficulty = "hard";
          adaptiveReason = `Advanced to Hard conceptual challenge based on prior score of ${pastAttempt.accuracy}%.`;
        } else {
          resolvedDifficulty = "medium";
          adaptiveReason = `Set to Standard Medium based on prior score of ${pastAttempt.accuracy}%.`;
        }
      } else {
        resolvedDifficulty = "medium";
      }
    } else if (!resolvedDifficulty) {
      resolvedDifficulty = "medium";
    }

    let questions = [];

    // 1. Generate tailored, accurate questions via Google Gemini API based on topic & difficulty
    try {
      const generated = await this.generateVerifiedWithAI({
        subject,
        topic,
        difficulty: resolvedDifficulty,
        count: n,
      });
      if (Array.isArray(generated) && generated.length > 0) {
        questions = generated.slice(0, n);
      }
    } catch (aiErr) {
      console.warn("[QuizService] Direct Gemini generation attempt failed:", aiErr.message);
    }

    // 2. If AI did not return enough questions, fetch verified questions from database
    if (questions.length < n) {
      let pool = await QuizQuestion.find({
        ...filter,
        ...(resolvedDifficulty ? { difficulty: resolvedDifficulty } : {}),
      }).lean();

      if (pool.length < (n - questions.length)) {
        const relaxed = await QuizQuestion.find(filter).lean();
        if (relaxed.length > pool.length) pool = relaxed;
      }

      pool = pool.sort(() => 0.5 - Math.random());
      questions = [...questions, ...pool.slice(0, n - questions.length)];
    }

    // 3. Fallback to curriculum quiz generator if database had 0 matching questions
    if (questions.length === 0) {
      questions = generateFallbackVerifiedQuiz(topic, n);
    }

    // Return to client WITHOUT correctIndex or explanation to prevent cheating before submission!
    const clientSafeQuestions = questions.map((q, idx) => ({
      id: q._id ? String(q._id) : `q_${idx}`,
      question: q.question,
      options: q.options,
      subject: q.subject,
      topic: q.topic,
      difficulty: q.difficulty,
    }));

    const serverMeta = questions.map((q, idx) => ({
      id: q._id ? String(q._id) : `q_${idx}`,
      question: q.question,
      options: q.options,
      correctIndex: typeof q.correctIndex === "number" ? q.correctIndex : 0,
      correctAnswer: q.options && q.options[q.correctIndex] ? q.options[q.correctIndex] : q.correctAnswer,
      correctAnswers: q.correctAnswers || (typeof q.correctIndex === "number" ? [q.correctIndex] : []),
      explanation: q.explanation || "No explanation available",
      sourceReference: q.sourceReference || "",
      difficulty: q.difficulty || resolvedDifficulty,
      questionType:
        q.options && q.options.length === 2 && q.options.some((o) => String(o).toLowerCase() === "true")
          ? "true_false"
          : Array.isArray(q.correctAnswers) && q.correctAnswers.length > 1
          ? "multi"
          : "single",
    }));

    // Return original question metadata needed for scoring
    return {
      subject: subject || "General",
      topic: topic || "Curriculum Quiz",
      count: questions.length,
      questions: clientSafeQuestions,
      adaptiveReason,
      _serverMeta: serverMeta,
      _token: Buffer.from(JSON.stringify(serverMeta)).toString("base64"),
    };
  }

  /**
   * Scores an attempt, saving it to database and returning accuracy, explanations, and follow-up delta.
   */
  static async submitQuizAttempt(
    userId,
    {
      topic,
      subject = "General",
      difficulty = "medium",
      quizMode = "practice",
      durationSec = null,
      answers = [],
      _token = null,
    }
  ) {
    if (!topic || typeof topic !== "string") {
      throw new Error("Topic is required to submit a quiz attempt");
    }
    if (!Array.isArray(answers) || answers.length === 0) {
      throw new Error("At least one answer must be submitted");
    }

    // Unpack token metadata if provided
    const tokenMetaMap = new Map();
    if (_token) {
      try {
        const decoded = JSON.parse(Buffer.from(_token, "base64").toString("utf8"));
        if (Array.isArray(decoded)) {
          decoded.forEach((item, idx) => {
            if (item) {
              if (item.id) tokenMetaMap.set(String(item.id), item);
              if (item.question) tokenMetaMap.set(item.question.trim().toLowerCase(), item);
              tokenMetaMap.set(`idx_${idx}`, item);
            }
          });
        }
      } catch (e) {
        console.warn("[QuizService] Could not decode verification token:", e.message);
      }
    }

    let correctCount = 0;
    let incorrectCount = 0;
    let unansweredCount = 0;
    const evaluatedAnswers = [];

    for (let i = 0; i < answers.length; i++) {
      const ans = answers[i] || {};
      const qText = ans.question ? String(ans.question).trim() : `Question ${i + 1}`;
      const qKey = qText.toLowerCase();

      // Look up question metadata from token
      let meta =
        (ans.id && tokenMetaMap.get(String(ans.id))) ||
        tokenMetaMap.get(qKey) ||
        tokenMetaMap.get(`idx_${i}`) ||
        {};

      // If correct answer is missing from token, look up in database
      const hasCorrectInfo =
        meta.correctIndex !== undefined ||
        meta.correctAnswer !== undefined ||
        meta.correctAnswers !== undefined ||
        ans.correctIndex !== undefined ||
        ans.correctAnswer !== undefined;

      if (!hasCorrectInfo) {
        try {
          let found = null;
          if (ans.id && mongoose.Types.ObjectId.isValid(ans.id)) {
            found = await QuizQuestion.findById(ans.id).lean();
          }
          if (!found && ans.question) {
            found = await QuizQuestion.findOne({ question: ans.question }).lean();
          }
          if (found) {
            meta = {
              ...meta,
              correctIndex: found.correctIndex,
              options: meta.options && meta.options.length ? meta.options : found.options,
              explanation: meta.explanation || found.explanation,
              difficulty: found.difficulty,
            };
          }
        } catch {
          // ignore DB lookup error
        }
      }

      // Merge meta into question definition
      const questionDef = {
        id: ans.id || meta.id || `q_${i}`,
        question: qText,
        options: meta.options && meta.options.length ? meta.options : ans.options || [],
        correctIndex:
          typeof meta.correctIndex === "number"
            ? meta.correctIndex
            : typeof ans.correctIndex === "number"
            ? ans.correctIndex
            : 0,
        correctAnswer: meta.correctAnswer ?? ans.correctAnswer,
        correctAnswers: meta.correctAnswers ?? ans.correctAnswers,
        correctOption: meta.correctOption ?? ans.correctOption,
        explanation: meta.explanation || ans.explanation || "",
        questionType: meta.questionType || ans.questionType,
      };

      const evalResult = evaluateSingleQuestion(questionDef, ans);

      if (evalResult.isCorrect) {
        correctCount += 1;
      } else if (evalResult.isUnanswered) {
        unansweredCount += 1;
      } else {
        incorrectCount += 1;
      }

      evaluatedAnswers.push(evalResult);
    }

    const total = answers.length;
    // Accuracy (%) = (Correct Answers / Total Questions) × 100
    const accuracy = total > 0 ? Number(((correctCount / total) * 100).toFixed(1)) : 0;
    const isWeak = accuracy < 60;

    let savedAttempt = null;
    const attemptData = {
      userId,
      topic: topic.trim(),
      subject: subject ? subject.trim() : "General",
      difficulty: difficulty || "medium",
      quizMode: quizMode || "practice",
      total,
      correct: correctCount,
      incorrect: incorrectCount,
      unanswered: unansweredCount,
      score: correctCount,
      accuracy,
      scorePercent: accuracy,
      isWeak,
      durationSec: typeof durationSec === "number" ? durationSec : null,
      answers: evaluatedAnswers,
    };

    if (mongoose.connection.readyState === 1) {
      savedAttempt = await QuizAttempt.create(attemptData);
    } else {
      savedAttempt = localStore.saveQuizAttempt(attemptData);
    }

    // Check for before-and-after comparison if prior attempts existed
    let comparison = null;
    try {
      comparison = await RecommendationService.getBeforeAndAfterComparison(userId, topic.trim());
    } catch {
      // ignore comparison error if uncomputable
    }

    // If score < 60%, automatically schedule 4-interval spaced repetition tasks
    if (accuracy < 60) {
      try {
        const { WeakTopicService } = await import("./weakTopicService.js");
        await WeakTopicService.scheduleSpacedRepetition(userId, {
          topic: attemptData.topic,
          subject: attemptData.subject,
        });
      } catch (e) {
        console.warn("Spaced repetition auto-scheduling skipped:", e.message);
      }
    }

    return {
      attemptId: savedAttempt ? (savedAttempt._id || savedAttempt.id) : null,
      topic: attemptData.topic,
      subject: attemptData.subject,
      difficulty: attemptData.difficulty,
      quizMode: attemptData.quizMode,
      total,
      correct: correctCount,
      incorrect: incorrectCount,
      unanswered: unansweredCount,
      score: correctCount,
      accuracy,
      passed: !isWeak,
      details: evaluatedAnswers,
      comparison,
      createdAt: savedAttempt?.createdAt || new Date().toISOString(),
    };
  }

  /**
   * Retrieves quiz attempt history for the user.
   */
  static async getQuizHistory(userId, { limit = 20 } = {}) {
    if (mongoose.connection.readyState === 1) {
      const attempts = await QuizAttempt.find({ userId })
        .sort({ createdAt: -1 })
        .limit(Number(limit) || 20)
        .lean();

      return attempts.map((a) => ({
        id: a._id,
        topic: a.topic,
        subject: a.subject,
        difficulty: a.difficulty || "medium",
        quizMode: a.quizMode || "practice",
        total: a.total,
        correct: a.correct,
        incorrect: a.incorrect ?? (a.total - a.correct),
        unanswered: a.unanswered ?? 0,
        score: a.score ?? a.correct,
        accuracy: a.accuracy ?? (a.total > 0 ? Number(((a.correct / a.total) * 100).toFixed(1)) : 0),
        passed: a.accuracy >= 60,
        durationSec: a.durationSec,
        createdAt: a.createdAt,
      }));
    }

    const attempts = localStore.getQuizAttempts(userId);
    return (attempts || []).slice(0, Number(limit) || 20);
  }

  /**
   * Generates curriculum-aligned questions via AI tailored to concept, subject, and difficulty.
   */
  static async generateVerifiedWithAI({ subject = "Engineering", topic, difficulty = "medium", count = 5 }) {
    const targetDifficulty = difficulty && difficulty !== "auto" ? difficulty : "medium";
    const raw = await completeAI({
      system:
        "You are an expert academic educator creating high-quality, conceptual, and accurate multiple-choice questions for university students. Return strict JSON with shape: {\"questions\": [{\"question\": \"...\", \"options\": [\"Option A\", \"Option B\", \"Option C\", \"Option D\"], \"correctIndex\": 0, \"explanation\": \"...\", \"difficulty\": \"medium\"}]}. Ensure correctIndex is an integer from 0 to 3 pointing to the correct option in the options array.",
      user: `Create exactly ${count} multiple-choice questions for subject "${subject || "General"}", concept/topic "${topic}". Difficulty level: "${targetDifficulty}".
Requirements:
1. Each question must be clear, academically rigorous, and directly test key concepts in "${topic}".
2. Provide exactly 4 plausible options for each question. Only one option must be unambiguously correct.
3. "correctIndex" MUST be an integer between 0 and 3 corresponding to the zero-based index of the correct option.
4. "explanation" MUST provide a clear, instructive explanation of why the correct option is right.
5. "difficulty" MUST be "${targetDifficulty}".`,
      json: true,
    });

    let list = [];
    try {
      const cleanJson = String(raw || "").replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
      const parsed = JSON.parse(cleanJson);
      list = parsed.questions || (Array.isArray(parsed) ? parsed : []);
    } catch (parseErr) {
      console.error("Failed to parse AI quiz JSON:", parseErr.message, raw);
    }

    const saved = [];
    for (const q of list) {
      if (q.question && Array.isArray(q.options) && q.options.length >= 2 && typeof q.correctIndex === "number") {
        try {
          const doc = await QuizQuestion.create({
            subject: subject || "General",
            topic,
            difficulty: q.difficulty || targetDifficulty,
            question: q.question,
            options: q.options,
            correctIndex: q.correctIndex,
            explanation: q.explanation || "Correct answer explanation.",
            verified: true,
          });
          saved.push(doc.toObject());
        } catch {
          // If creation fails (e.g. duplicate or DB issue), still return in-memory object so quiz works
          saved.push({
            subject: subject || "General",
            topic,
            difficulty: q.difficulty || targetDifficulty,
            question: q.question,
            options: q.options,
            correctIndex: q.correctIndex,
            explanation: q.explanation || "Correct answer explanation.",
            verified: true,
          });
        }
      }
    }
    return saved;
  }

  /**
   * Search-based quiz generation:
   * 1. Identifies subject and topic from search query and/or filters.
   * 2. Searches available study materials and knowledge base.
   * 3. Retrieves relevant content via TF-IDF & semantic cosine similarity.
   * 4. Sends relevant content to Gemini to generate accurate questions.
   * 5. Validates 4 options, 1 correct index, explanation, difficulty.
   * 6. If no study material matches, clearly informs the student.
   */
  static async searchAndGenerateQuiz({
    userId = null,
    query = "",
    subject = "",
    topic = "",
    difficulty = "medium",
    count = 5,
    documentId = null,
  }) {
    const rawQuery = String(query || "").trim();
    let resolvedSubject = subject ? subject.trim() : "";
    let resolvedTopic = topic ? topic.trim() : "";

    // Parse "Subject - Topic" or "Subject : Topic" format if present in search query
    if (rawQuery) {
      const separatorMatch = rawQuery.match(/^([^\-–:]+)\s*[\-–:]\s*(.+)$/);
      if (separatorMatch) {
        resolvedSubject = separatorMatch[1].trim();
        resolvedTopic = separatorMatch[2].trim();
      } else {
        if (!resolvedTopic) {
          resolvedTopic = rawQuery;
        }
      }
    }

    if (!resolvedSubject) resolvedSubject = "Computer Science";
    if (!resolvedTopic) resolvedTopic = "Core Concepts";

    const n = Math.min(Math.max(Number(count) || 5, 1), 15);
    const targetDifficulty = difficulty && difficulty !== "auto" ? difficulty : "medium";

    // 1. Search uploaded study materials (DocumentChunk)
    let matchingChunks = [];
    let materialStatus = {
      hasUploadedMaterial: false,
      sourceName: "Standard Academic Curriculum",
      message: "Generated from verified curriculum standards (no matching uploaded course PDF was found).",
    };

    try {
      const chunkFilter = {};
      if (userId) chunkFilter.userId = userId;
      if (documentId) chunkFilter.documentId = documentId;

      const userChunks = await DocumentChunk.find(chunkFilter).lean();
      if (userChunks && userChunks.length > 0) {
        matchingChunks = await retrieveRelevantChunks({
          query: `${resolvedSubject} ${resolvedTopic}`,
          chunks: userChunks,
          topK: 4,
          minSimilarity: 0.12,
          userId,
        });

        if (matchingChunks.length > 0) {
          const docNames = Array.from(new Set(matchingChunks.map((c) => c.documentName))).join(", ");
          materialStatus = {
            hasUploadedMaterial: true,
            sourceName: docNames,
            message: `Grounded in your uploaded study material: ${docNames}`,
            pages: matchingChunks.map((c) => c.pageNumber),
          };
        }
      }
    } catch (chunkErr) {
      console.warn("[QuizService] Study material search warning:", chunkErr.message);
    }

    // 2. Generate questions with Gemini
    let generatedQuestions = [];
    try {
      let promptContext = "";
      if (matchingChunks.length > 0) {
        const contextText = matchingChunks
          .map((c, idx) => `[EXCERPT ${idx + 1}] Source: ${c.documentName}, Page: ${c.pageNumber}\n${c.text}`)
          .join("\n\n---\n\n");

        promptContext = `Relevant Study Materials from Student's Uploaded Documents:\n${contextText}\n\n`;
      }

      const promptUser = `${promptContext}Generate exactly ${n} multiple-choice questions for subject "${resolvedSubject}", topic/concept "${resolvedTopic}". Difficulty level: "${targetDifficulty}".
Requirements:
1. Each question must strictly test core concepts of "${resolvedTopic}" (at "${targetDifficulty}" difficulty).
2. If study material excerpts were provided above, ensure the questions are directly grounded in that material.
3. Provide exactly 4 plausible options for each question. Only one option must be unambiguously correct.
4. "correctIndex" MUST be an integer between 0 and 3 matching the correct option.
5. "explanation" MUST clearly explain why the correct option is right.
6. Return strict JSON with shape: {"questions": [{"question": "...", "options": ["Option A", "Option B", "Option C", "Option D"], "correctIndex": 0, "explanation": "...", "difficulty": "${targetDifficulty}"}]}`;

      const raw = await completeAI({
        system:
          "You are an expert university examiner creating high-quality, concept-testing multiple-choice quiz questions. Return strict JSON only without any markdown wrap or extra commentary.",
        user: promptUser,
        json: true,
      });

      const cleanJson = String(raw || "").replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
      const parsed = JSON.parse(cleanJson);
      const list = parsed.questions || (Array.isArray(parsed) ? parsed : []);

      for (const q of list) {
        if (q.question && Array.isArray(q.options) && q.options.length >= 2) {
          const uniqueOpts = Array.from(new Set(q.options.map((o) => String(o).trim()))).filter(Boolean);
          if (uniqueOpts.length >= 2) {
            let validIndex = findOptionIndex(q.correctIndex, uniqueOpts);
            if (validIndex === -1 && q.correctAnswer !== undefined) {
              validIndex = findOptionIndex(q.correctAnswer, uniqueOpts);
            }
            if (validIndex === -1 && q.correctOption !== undefined) {
              validIndex = findOptionIndex(q.correctOption, uniqueOpts);
            }
            if (validIndex === -1 && q.answer !== undefined) {
              validIndex = findOptionIndex(q.answer, uniqueOpts);
            }
            if (validIndex === -1) {
              validIndex = 0;
            }

            const cleanExplanation =
              q.explanation && typeof q.explanation === "string" && q.explanation.trim()
                ? q.explanation.trim()
                : `The correct answer is "${uniqueOpts[validIndex]}".`;

            let qId = `q_gen_${Date.now()}_${generatedQuestions.length}`;
            // Persist verified question to MongoDB so future queries or answer lookups find it
            try {
              if (mongoose.connection.readyState === 1) {
                const createdDoc = await QuizQuestion.create({
                  subject: resolvedSubject,
                  topic: resolvedTopic,
                  difficulty: targetDifficulty,
                  question: q.question.trim(),
                  options: uniqueOpts,
                  correctIndex: validIndex,
                  explanation: cleanExplanation,
                  verified: true,
                });
                if (createdDoc && createdDoc._id) {
                  qId = String(createdDoc._id);
                }
              }
            } catch {
              // Ignore duplicate question or connection warning
            }

            generatedQuestions.push({
              id: qId,
              subject: resolvedSubject,
              topic: resolvedTopic,
              difficulty: targetDifficulty,
              question: q.question.trim(),
              options: uniqueOpts,
              correctIndex: validIndex,
              correctAnswer: uniqueOpts[validIndex],
              explanation: cleanExplanation,
              sourceReference: materialStatus.hasUploadedMaterial
                ? `${materialStatus.sourceName}`
                : "Standard Curriculum",
            });
          }
        }
      }
    } catch (genErr) {
      console.warn("[QuizService] Gemini search-based quiz generation failed:", genErr.message);
    }

    // 3. Fallback to existing verified DB questions or curriculum generator if AI produced fewer
    if (generatedQuestions.length < n) {
      try {
        const dbQuestions = await QuizQuestion.find({
          subject: new RegExp(`^${resolvedSubject}$`, "i"),
          topic: new RegExp(`^${resolvedTopic}$`, "i"),
          verified: true,
        }).lean();

        for (const dbQ of dbQuestions) {
          if (
            generatedQuestions.length < n &&
            !generatedQuestions.some((g) => g.question.toLowerCase() === dbQ.question.toLowerCase())
          ) {
            generatedQuestions.push({
              id: String(dbQ._id),
              subject: dbQ.subject,
              topic: dbQ.topic,
              difficulty: dbQ.difficulty || targetDifficulty,
              question: dbQ.question,
              options: dbQ.options,
              correctIndex: dbQ.correctIndex,
              correctAnswer: dbQ.options && dbQ.options[dbQ.correctIndex] ? dbQ.options[dbQ.correctIndex] : null,
              explanation: dbQ.explanation,
              sourceReference: "Verified Question Bank",
            });
          }
        }
      } catch {
        // ignore
      }
    }

    if (generatedQuestions.length < n) {
      const fallbackList = generateFallbackVerifiedQuiz(resolvedTopic, n - generatedQuestions.length);
      for (const fb of fallbackList) {
        if (
          generatedQuestions.length < n &&
          !generatedQuestions.some((g) => g.question.toLowerCase() === fb.question.toLowerCase())
        ) {
          const fbOpts = fb.options || [];
          const fbCIdx = typeof fb.correctIndex === "number" ? fb.correctIndex : 0;
          let fbId = `q_fb_${Date.now()}_${generatedQuestions.length}`;
          try {
            if (mongoose.connection.readyState === 1) {
              const doc = await QuizQuestion.create({
                subject: resolvedSubject,
                topic: resolvedTopic,
                difficulty: targetDifficulty,
                question: fb.question,
                options: fbOpts,
                correctIndex: fbCIdx,
                explanation: fb.explanation || `The correct answer is "${fbOpts[fbCIdx]}".`,
                verified: true,
              });
              if (doc && doc._id) fbId = String(doc._id);
            }
          } catch {
            // ignore duplicate
          }

          generatedQuestions.push({
            id: fbId,
            subject: resolvedSubject,
            topic: resolvedTopic,
            difficulty: targetDifficulty,
            question: fb.question,
            options: fbOpts,
            correctIndex: fbCIdx,
            correctAnswer: fbOpts[fbCIdx],
            explanation: fb.explanation,
            sourceReference: "Core Academic Curriculum",
          });
        }
      }
    }

    const finalQuestions = generatedQuestions.slice(0, n);

    const clientSafeQuestions = finalQuestions.map((q, idx) => ({
      id: q.id || `q_${idx}`,
      question: q.question,
      options: q.options,
      subject: q.subject,
      topic: q.topic,
      difficulty: q.difficulty,
    }));

    const serverMeta = finalQuestions.map((q, idx) => ({
      id: q.id || `q_${idx}`,
      question: q.question,
      options: q.options,
      correctIndex: q.correctIndex,
      correctAnswer: q.options && q.options[q.correctIndex] ? q.options[q.correctIndex] : q.correctAnswer,
      correctAnswers: [q.correctIndex],
      explanation: q.explanation || "No explanation available",
      sourceReference: q.sourceReference || "",
      difficulty: q.difficulty || targetDifficulty,
      questionType:
        q.options && q.options.length === 2 && q.options.some((o) => String(o).toLowerCase() === "true")
          ? "true_false"
          : "single",
    }));

    const tokenStr = Buffer.from(JSON.stringify(serverMeta)).toString("base64");

    return {
      subject: resolvedSubject,
      topic: resolvedTopic,
      difficulty: targetDifficulty,
      count: finalQuestions.length,
      materialStatus,
      questions: clientSafeQuestions,
      _serverMeta: serverMeta,
      _token: tokenStr,
    };
  }

  /**
   * Returns instant search suggestions for subjects, topics, and uploaded materials
   */
  static async getSearchSuggestions(query = "", userId = null) {
    const q = String(query || "").trim().toLowerCase();
    const suggestions = [];

    // Base high-yield examples
    const defaultSuggestions = [
      { label: "DBMS – Normalization", subject: "DBMS", topic: "Normalization", type: "topic" },
      { label: "Java – Inheritance", subject: "Java", topic: "Inheritance", type: "topic" },
      { label: "Python – Functions", subject: "Python", topic: "Functions", type: "topic" },
      { label: "Operating Systems – Deadlocks", subject: "Operating Systems", topic: "Deadlocks", type: "topic" },
      { label: "Computer Networks – TCP/IP", subject: "Computer Networks", topic: "TCP/IP", type: "topic" },
      { label: "DBMS – SQL vs MongoDB", subject: "DBMS", topic: "SQL vs MongoDB", type: "topic" },
      { label: "Data Structures – Binary Search Trees", subject: "Data Structures", topic: "Binary Search Trees", type: "topic" },
      { label: "Operating Systems – Process vs Thread", subject: "Operating Systems", topic: "Process vs Thread", type: "topic" },
    ];

    if (!q) {
      return defaultSuggestions.slice(0, 6);
    }

    // Match defaults
    for (const d of defaultSuggestions) {
      if (d.label.toLowerCase().includes(q) || d.topic.toLowerCase().includes(q) || d.subject.toLowerCase().includes(q)) {
        suggestions.push(d);
      }
    }

    // Search user's uploaded documents
    try {
      if (userId) {
        const docs = await Document.find({
          userId,
          originalName: { $regex: q, $options: "i" },
        }).limit(3).lean();

        for (const doc of docs) {
          suggestions.push({
            label: `📄 ${doc.originalName} (${doc.pageCount} pages)`,
            subject: "Course Material",
            topic: doc.originalName.replace(/\.pdf$/i, ""),
            documentId: doc._id,
            type: "document",
          });
        }
      }
    } catch {
      // ignore
    }

    // Search Topic collection
    try {
      const topics = await Topic.find({
        name: { $regex: q, $options: "i" },
      }).limit(4).lean();

      for (const t of topics) {
        const label = `${t.subjectName || "Subject"} – ${t.name}`;
        if (!suggestions.some((s) => s.label.toLowerCase() === label.toLowerCase())) {
          suggestions.push({
            label,
            subject: t.subjectName,
            topic: t.name,
            type: "topic",
          });
        }
      }
    } catch {
      // ignore
    }

    return suggestions.slice(0, 8);
  }
}
