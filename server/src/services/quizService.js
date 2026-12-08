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

const QUIZ_TOPIC_STOPWORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "from",
  "into",
  "about",
  "what",
  "how",
  "why",
  "basics",
  "basic",
  "core",
  "concepts",
  "concept",
  "introduction",
  "intro",
  "overview",
  "quiz",
  "practice",
  "topic",
  "subject",
  "fundamentals",
  "fundamental",
  "principles",
  "principle",
  "in",
  "of",
  "to",
  "on",
  "vs",
  "or",
  "a",
  "an",
]);

const QUIZ_DOMAIN_PROFILES = [
  {
    id: "java_oop",
    group: "java_oop",
    triggers: ["java", "inheritance", "polymorphism", "encapsulation", "abstraction", "jvm", "jdk", "oop", "object oriented", "object-oriented"],
    concepts: [
      "java", "jvm", "jdk", "extends", "implements", "super", "superclass", "subclass",
      "override", "overriding", "overloading", "inheritance", "polymorphism", "encapsulation",
      "abstract", "interface", "constructor", "class", "object", "final", "static", "protected",
    ],
    exclusiveMarkers: [/\bjava\b/, /\bjvm\b/, /\bjdk\b/, /\bextends\b/, /\bsuperclass\b/, /\bsubclass\b/, /\bmethod overriding\b/, /\bjava\.lang\b/],
  },
  {
    id: "machine_learning",
    group: "ai_ml",
    triggers: ["machine learning", "ml", "supervised", "unsupervised", "reinforcement learning", "regression", "classification", "clustering"],
    concepts: [
      "machine learning", "supervised", "unsupervised", "reinforcement", "regression",
      "classification", "clustering", "overfitting", "underfitting", "bias", "variance",
      "training", "validation", "test set", "cross-validation", "gradient descent",
      "decision tree", "random forest", "svm", "support vector", "k-means", "knn",
      "naive bayes", "feature", "model", "label", "regularization", "precision",
      "recall", "f1", "roc", "auc", "loss function", "hyperparameter", "ensemble",
      "bagging", "boosting", "pca", "dataset", "algorithm",
    ],
    exclusiveMarkers: [/\boverfitting\b/, /\bunderfitting\b/, /\bcross-validation\b/, /\brandom forest\b/, /\bk-means\b/, /\bsupervised learning\b/, /\bunsupervised learning\b/],
  },
  {
    id: "neural_networks",
    group: "ai_ml",
    triggers: ["neural network", "neural networks", "deep learning", "perceptron", "backpropagation", "cnn", "rnn", "transformer"],
    concepts: [
      "neural", "neuron", "perceptron", "activation", "relu", "sigmoid", "tanh",
      "softmax", "backpropagation", "feedforward", "hidden layer", "weight", "bias",
      "loss", "gradient", "epoch", "cnn", "convolutional", "rnn", "recurrent", "lstm",
      "transformer", "attention", "mlp", "dropout", "batch normalization",
      "vanishing gradient", "forward pass", "layer",
    ],
    exclusiveMarkers: [/\bbackpropagation\b/, /\bactivation function\b/, /\brelu\b/, /\bperceptron\b/, /\bhidden layer\b/, /\bvanishing gradient\b/],
  },
  {
    id: "dbms_normalization",
    group: "dbms",
    triggers: ["dbms", "normalization", "normal form", "sql", "database", "relational", "bcnf", "acid", "indexing"],
    concepts: [
      "dbms", "database", "normalization", "normal form", "1nf", "2nf", "3nf", "bcnf",
      "4nf", "5nf", "functional dependency", "partial dependency", "transitive dependency",
      "candidate key", "superkey", "primary key", "foreign key", "anomaly", "insertion",
      "deletion", "update anomaly", "redundancy", "decomposition", "lossless", "relational",
      "relation", "table", "tuple", "attribute", "schema", "atomic", "sql", "acid",
    ],
    exclusiveMarkers: [/\b1nf\b/, /\b2nf\b/, /\b3nf\b/, /\bbcnf\b/, /\bnormal form\b/, /\btransitive dependency\b/, /\bpartial dependency\b/, /\bfunctional dependency\b/, /\bdbms\b/],
  },
  {
    id: "python_functions",
    group: "python",
    triggers: ["python", "def", "decorator", "lambda", "generator", "recursion"],
    concepts: [
      "python", "def", "function", "return", "yield", "lambda", "parameter", "argument",
      "args", "kwargs", "positional", "keyword", "default", "scope", "legb", "global",
      "nonlocal", "closure", "decorator", "recursion", "docstring", "none", "callable",
    ],
    exclusiveMarkers: [/\bpython\b/, /\bdef\s+\w+\s*\(/, /\b\*\*kwargs\b/, /\b\*args\b/, /\bnonlocal\b/],
  },
  {
    id: "os_deadlocks",
    group: "os",
    triggers: ["operating system", "operating systems", "deadlock", "deadlocks", "process", "scheduling", "semaphore", "mutex", "concurrency", "virtual memory", "paging"],
    concepts: [
      "operating system", "deadlock", "mutual exclusion", "hold and wait", "no preemption",
      "circular wait", "coffman", "banker", "safe state", "unsafe state",
      "resource allocation graph", "starvation", "livelock", "prevention", "avoidance",
      "detection", "recovery", "preempt", "process", "thread", "lock", "mutex", "semaphore",
    ],
    exclusiveMarkers: [/\bcoffman\b/, /\bbanker'?s algorithm\b/, /\bcircular wait\b/, /\bhold and wait\b/, /\bno preemption\b/, /\bresource allocation graph\b/, /\bdeadlock\b/],
  },
  {
    id: "computer_networks_tcpip",
    group: "networks",
    triggers: ["computer network", "computer networks", "tcp", "ip", "tcp/ip", "networking", "osi", "http", "routing", "dns"],
    concepts: [
      "tcp", "ip", "tcp/ip", "transport", "network layer", "application layer",
      "internet layer", "link layer", "handshake", "three-way", "syn", "ack", "fin",
      "congestion", "flow control", "sliding window", "udp", "http", "dns", "arp",
      "icmp", "packet", "segment", "datagram", "port", "socket", "ipv4", "ipv6",
      "subnet", "routing", "checksum", "reliable", "connection-oriented", "osi", "protocol",
    ],
    exclusiveMarkers: [/\btcp\/ip\b/, /\bthree-way handshake\b/, /\bosi model\b/, /\bsubnet mask\b/, /\bdatagram\b/, /\bicmp\b/, /\bsyn-ack\b/],
  },
];

const GENERIC_TEMPLATE_PATTERNS = [
  /is defined by formal principles,\s*structural consistency/i,
  /governing invariant must be preserved/i,
  /primary conceptual definition of/i,
  /confusing theoretical average-case expectations with catastrophic/i,
];

function extractTopicTokens(topicText) {
  const normalized = String(topicText || "").toLowerCase();
  const rawTokens = normalized.split(/[\s,–\-:|()]+/).filter(Boolean);
  const tokens = new Set();
  for (const tok of rawTokens) {
    for (const part of tok.split("/")) {
      const cleaned = part.replace(/^[^a-z0-9+#]+|[^a-z0-9+#]+$/g, "");
      if (cleaned.length >= 2 && !QUIZ_TOPIC_STOPWORDS.has(cleaned)) {
        tokens.add(cleaned);
      }
    }
    const whole = tok.replace(/^[^a-z0-9+#]+|[^a-z0-9+#]+$/g, "");
    if (whole.length >= 2 && !QUIZ_TOPIC_STOPWORDS.has(whole)) {
      tokens.add(whole);
    }
  }
  return Array.from(tokens);
}

function buildTopicValidationContext(topicText) {
  const lower = String(topicText || "").toLowerCase();
  const tokens = extractTopicTokens(topicText);
  const activeProfiles = QUIZ_DOMAIN_PROFILES.filter((profile) =>
    profile.triggers.some((trig) => {
      if (trig.includes(" ") || trig.includes("/") || trig.includes("-")) {
        return lower.includes(trig);
      }
      return tokens.includes(trig) || new RegExp(`\\b${trig.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(lower);
    })
  );
  const activeGroups = new Set(activeProfiles.map((p) => p.group));
  const allowedConcepts = Array.from(new Set(activeProfiles.flatMap((p) => p.concepts)));
  const forbiddenProfiles = QUIZ_DOMAIN_PROFILES.filter((p) => !activeGroups.has(p.group));
  return { lower, tokens, activeProfiles, allowedConcepts, forbiddenProfiles };
}

function validateGeneratedQuestion(q, validationCtx) {
  if (!q || typeof q.question !== "string" || !Array.isArray(q.options)) {
    return { valid: false, reason: "Missing question text or options array" };
  }

  const questionText = q.question.trim();
  if (questionText.length < 10) {
    return { valid: false, reason: "Question text too short" };
  }
  if (GENERIC_TEMPLATE_PATTERNS.some((re) => re.test(questionText))) {
    return { valid: false, reason: "Generic boilerplate template rejected" };
  }

  const uniqueOpts = Array.from(new Set(q.options.map((o) => String(o).trim()))).filter(Boolean);
  if (uniqueOpts.length !== 4) {
    return { valid: false, reason: `Expected 4 distinct options, got ${uniqueOpts.length}` };
  }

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
  if (validIndex < 0 || validIndex > 3) {
    return { valid: false, reason: "Unresolvable correctIndex" };
  }

  const explanationText =
    typeof q.explanation === "string" && q.explanation.trim().length >= 5
      ? q.explanation.trim()
      : `The correct answer is "${uniqueOpts[validIndex]}".`;

  const combined = `${questionText} ${uniqueOpts.join(" ")} ${explanationText}`.toLowerCase();

  // Check for cross-domain leak (e.g. Java Inheritance appearing inside Machine Learning)
  for (const fProfile of validationCtx.forbiddenProfiles) {
    if (fProfile.exclusiveMarkers.some((marker) => marker.test(combined))) {
      return {
        valid: false,
        reason: `Off-topic domain drift detected (${fProfile.id})`,
      };
    }
  }

  // Check positive topic/concept grounding
  const matchesToken = validationCtx.tokens.some((tok) => {
    if (tok.length >= 5) {
      return combined.includes(tok.slice(0, 5));
    }
    return new RegExp(`\\b${tok.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(combined);
  });

  const matchesDomainConcept =
    validationCtx.allowedConcepts.length > 0 &&
    validationCtx.allowedConcepts.some((c) => {
      if (c.includes(" ") || c.includes("/") || c.includes("-")) {
        return combined.includes(c);
      }
      return new RegExp(`\\b${c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(combined);
    });

  if (validationCtx.activeProfiles.length > 0 && !matchesToken && !matchesDomainConcept) {
    return { valid: false, reason: "Question lacks relevance to requested topic" };
  }

  return {
    valid: true,
    hasTokenOrConceptMatch: matchesToken || matchesDomainConcept,
    normalized: {
      question: questionText,
      options: uniqueOpts,
      correctIndex: validIndex,
      explanation: explanationText,
    },
  };
}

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
    const rawSubject = subject ? String(subject).trim() : "";
    const rawTopic = topic ? String(topic).trim() : "";

    let resolvedSubject = "";
    let resolvedTopic = "";

    // Capture the exact searched input as primary source of topic scope.
    if (rawQuery) {
      const separatorMatch = rawQuery.match(/^([^\-–:]+)\s*[\-–:]\s*(.+)$/);
      if (separatorMatch) {
        resolvedSubject = separatorMatch[1].trim();
        resolvedTopic = separatorMatch[2].trim();
      } else {
        resolvedTopic = rawQuery;
        if (
          rawSubject &&
          rawSubject.toLowerCase() !== "general" &&
          rawSubject.toLowerCase() !== rawQuery.toLowerCase()
        ) {
          resolvedSubject = rawSubject;
        }
      }
    } else {
      resolvedTopic = rawTopic || rawSubject;
      if (rawSubject && rawSubject.toLowerCase() !== "general") {
        resolvedSubject = rawSubject;
      }
    }

    if (!resolvedTopic) {
      throw new Error("A search query or topic is required to generate quiz questions.");
    }

    const displayTopic =
      rawQuery ||
      (resolvedSubject && resolvedSubject.toLowerCase() !== resolvedTopic.toLowerCase()
        ? `${resolvedSubject} – ${resolvedTopic}`
        : resolvedTopic);

    const n = Math.min(Math.max(Number(count) || 5, 1), 15);
    let targetDifficulty = difficulty && difficulty !== "auto" ? difficulty : "medium";
    let adaptiveReason = null;

    if (userId && (!difficulty || difficulty === "auto") && mongoose.connection.readyState === 1) {
      try {
        const escapedTopic = resolvedTopic.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const pastAttempt = await QuizAttempt.findOne({
          userId,
          topic: new RegExp(`^${escapedTopic}$`, "i"),
        }).sort({ createdAt: -1 });

        if (pastAttempt) {
          if (pastAttempt.accuracy < 60) {
            targetDifficulty = "easy";
            adaptiveReason = `Adapted to Easy fundamentals based on prior assessment score of ${pastAttempt.accuracy}%.`;
          } else if (pastAttempt.accuracy >= 80) {
            targetDifficulty = "hard";
            adaptiveReason = `Advanced to Hard conceptual challenge based on prior score of ${pastAttempt.accuracy}%.`;
          } else {
            targetDifficulty = "medium";
            adaptiveReason = `Set to Standard Medium based on prior score of ${pastAttempt.accuracy}%.`;
          }
        }
      } catch {
        // Ignore adaptive lookup failure
      }
    }

    const validationCtx = buildTopicValidationContext(displayTopic);

    // 1. Search uploaded study materials (DocumentChunk) only if genuinely relevant to requested topic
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
        const candidateChunks = await retrieveRelevantChunks({
          query: displayTopic,
          chunks: userChunks,
          topK: 4,
          minSimilarity: 0.25,
          userId,
        });

        matchingChunks = candidateChunks.filter((c) => {
          const textLower = String(c.text || "").toLowerCase();
          return validationCtx.tokens.some((tok) => textLower.includes(tok));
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

    let promptContext = "";
    if (matchingChunks.length > 0) {
      const contextText = matchingChunks
        .map((c, idx) => `[EXCERPT ${idx + 1}] Source: ${c.documentName}, Page: ${c.pageNumber}\n${c.text}`)
        .join("\n\n---\n\n");

      promptContext = `Relevant Study Materials from Student's Uploaded Documents (use ONLY if directly about "${displayTopic}"):\n${contextText}\n\n`;
    }

    const runStrictQuizGeneration = async (neededCount, correctionNote = "", temperature = 0.2) => {
      const subjectLine = resolvedSubject ? `SUBJECT AREA: ${resolvedSubject}\n` : "";
      const correctionBlock = correctionNote ? `\nCORRECTION REQUIRED:\n${correctionNote}\n` : "";
      const promptUser = `${promptContext}You are an expert academic quiz generator.

Generate exactly ${neededCount} multiple-choice questions exclusively about the following requested topic:

TOPIC: ${displayTopic}
${subjectLine}DIFFICULTY: ${targetDifficulty}

Every question, answer option, correct answer, and explanation MUST be directly relevant to "${displayTopic}".

STRICT RULES:
- Do not introduce unrelated topics.
- Do not switch to another programming language or subject unless explicitly named in TOPIC.
- Do not reuse questions from previous quizzes.
- Do not generate generic filler questions unrelated to the requested concept.
- Do not assume a default subject (such as Java, DBMS, or Python) unless it is part of TOPIC.
- Do not change the topic even if the user prompt is broad or short.
- Stay 100% focused on "${displayTopic}" at "${targetDifficulty}" difficulty.
${correctionBlock}
FORMAT REQUIREMENTS:
1. Provide exactly 4 distinct plausible options for each question, with only 1 unambiguously correct answer.
2. "correctIndex" MUST be an integer from 0 to 3 matching the zero-based index of the correct option in "options".
3. "explanation" MUST clearly explain why the correct option is right in the context of "${displayTopic}".
4. Return strict JSON only with shape:
{"questions": [{"question": "...", "options": ["Option A", "Option B", "Option C", "Option D"], "correctIndex": 0, "explanation": "...", "difficulty": "${targetDifficulty}"}]}`;

      const raw = await completeAI({
        system:
          "You are an expert university examiner creating strictly topic-scoped multiple-choice quiz questions. Never switch subjects or deviate from the requested TOPIC. Return valid JSON only without markdown fences or extra commentary.",
        user: promptUser,
        json: true,
        temperature,
      });

      const cleanJson = String(raw || "").replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
      const parsed = JSON.parse(cleanJson);
      return Array.isArray(parsed?.questions) ? parsed.questions : Array.isArray(parsed) ? parsed : [];
    };

    // 2. Generate and strictly validate topic relevance (with 1 corrective retry if off-topic/short)
    const validatedPool = [];
    const seenQuestions = new Set();
    const rejectionReasons = [];

    const ingestCandidateList = (list) => {
      let batchTokenMatchCount = 0;
      const acceptedInBatch = [];

      for (const item of list) {
        const verdict = validateGeneratedQuestion(item, validationCtx);
        if (!verdict.valid) {
          rejectionReasons.push(verdict.reason);
          continue;
        }
        const key = verdict.normalized.question.toLowerCase();
        if (seenQuestions.has(key)) continue;
        if (verdict.hasTokenOrConceptMatch) batchTokenMatchCount += 1;
        acceptedInBatch.push(verdict.normalized);
      }

      // For open/arbitrary topics outside known CS profiles, ensure the batch as a whole actually mentions the topic
      if (
        validationCtx.activeProfiles.length === 0 &&
        acceptedInBatch.length > 0 &&
        batchTokenMatchCount === 0
      ) {
        rejectionReasons.push(`Batch questions did not reference "${displayTopic}"`);
        return;
      }

      for (const norm of acceptedInBatch) {
        if (validatedPool.length >= n) break;
        const key = norm.question.toLowerCase();
        if (!seenQuestions.has(key)) {
          seenQuestions.add(key);
          validatedPool.push(norm);
        }
      }
    };

    try {
      const attempt1 = await runStrictQuizGeneration(n, "", 0.2);
      ingestCandidateList(attempt1);
    } catch (genErr) {
      console.warn("[QuizService] Gemini strict quiz attempt 1 failed:", genErr.message);
      rejectionReasons.push(genErr.message);
    }

    if (validatedPool.length < n) {
      const remaining = n - validatedPool.length;
      const uniqueReasons = Array.from(new Set(rejectionReasons)).slice(0, 3).join("; ");
      const correctionNote = uniqueReasons
        ? `Previous output was rejected (${uniqueReasons}). Every single question MUST explicitly test "${displayTopic}" and nothing else.`
        : `Generate fresh, strictly scoped questions exclusively testing "${displayTopic}".`;

      try {
        const attempt2 = await runStrictQuizGeneration(remaining, correctionNote, 0.15);
        ingestCandidateList(attempt2);
      } catch (retryErr) {
        console.warn("[QuizService] Gemini strict quiz retry failed:", retryErr.message);
      }
    }

    if (validatedPool.length === 0) {
      throw new Error(
        `Could not generate verified quiz questions strictly for "${displayTopic}". Please check your topic and try again.`
      );
    }

    const generatedQuestions = [];
    for (const norm of validatedPool.slice(0, n)) {
      let qId = `q_gen_${Date.now()}_${generatedQuestions.length}`;
      try {
        if (mongoose.connection.readyState === 1) {
          const createdDoc = await QuizQuestion.create({
            subject: resolvedSubject || resolvedTopic,
            topic: resolvedTopic,
            difficulty: targetDifficulty,
            question: norm.question,
            options: norm.options,
            correctIndex: norm.correctIndex,
            explanation: norm.explanation,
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
        subject: resolvedSubject || "",
        topic: resolvedTopic,
        difficulty: targetDifficulty,
        question: norm.question,
        options: norm.options,
        correctIndex: norm.correctIndex,
        correctAnswer: norm.options[norm.correctIndex],
        explanation: norm.explanation,
        sourceReference: materialStatus.hasUploadedMaterial
          ? `${materialStatus.sourceName}`
          : "Standard Curriculum",
      });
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
      questionType: "single",
    }));

    const tokenStr = Buffer.from(JSON.stringify(serverMeta)).toString("base64");

    return {
      subject: resolvedSubject,
      topic: resolvedTopic,
      difficulty: targetDifficulty,
      count: finalQuestions.length,
      materialStatus,
      adaptiveReason,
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
