/**
 * Quiz Verification, Scoring, Weak-Topic Detection, and Rule-Based Recommendations
 * Follows the Learn Weave framework with zero fake heuristics.
 */
import { generateTopicQuiz } from "./topicQuizEngine.js";

export const DEFAULT_WEAK_TOPIC_THRESHOLD = 60; // 60% proficiency threshold

/**
 * Validates and normalizes raw questions into a verified MCQ format.
 * Ensures:
 * - Non-empty question text
 * - Valid options array (minimum 2, typically 4 options, duplicate options eliminated)
 * - Integer correctIndex within range [0, options.length - 1]
 * - Meaningful explanation present (auto-generated if absent)
 */
export function verifyAndNormalizeQuizQuestions(rawQuestions, topic = "General") {
  if (!Array.isArray(rawQuestions) || rawQuestions.length === 0) {
    throw new Error("Questions must be a non-empty array");
  }

  const normalized = [];

  for (let i = 0; i < rawQuestions.length; i++) {
    const item = rawQuestions[i];
    if (!item || typeof item !== "object") {
      throw new Error(`Question at index ${i} is invalid`);
    }

    const questionText = typeof item.question === "string" ? item.question.trim() : "";
    if (!questionText) {
      throw new Error(`Question at index ${i} has empty question text`);
    }

    // Normalize options
    let rawOptions = Array.isArray(item.options) ? item.options : [];
    let options = rawOptions
      .map((opt) => (opt != null ? String(opt).trim() : ""))
      .filter(Boolean);

    // Ensure distinct options
    const uniqueOptions = [];
    for (const opt of options) {
      if (!uniqueOptions.includes(opt)) {
        uniqueOptions.push(opt);
      }
    }

    if (uniqueOptions.length < 2) {
      throw new Error(`Question at index ${i} requires at least 2 distinct options`);
    }

    // Validate correctIndex
    let cIdx = Number(item.correctIndex);
    if (!Number.isInteger(cIdx) || cIdx < 0 || cIdx >= uniqueOptions.length) {
      // If correctIndex was pointing to original options array before deduplication, check value
      if (item.correctAnswer && uniqueOptions.includes(item.correctAnswer)) {
        cIdx = uniqueOptions.indexOf(item.correctAnswer);
      } else {
        cIdx = 0; // Safe deterministic fallback
      }
    }

    // Explanation
    let explanation = typeof item.explanation === "string" ? item.explanation.trim() : "";
    if (!explanation) {
      const correctText = uniqueOptions[cIdx];
      explanation = `Correct answer is "${correctText}". This directly reflects the core principles and definitions of ${topic}.`;
    }

    normalized.push({
      question: questionText,
      options: uniqueOptions,
      correctIndex: cIdx,
      explanation,
    });
  }

  return normalized;
}

/**
 * Resolves any representation of an option (index, letter, label, text, boolean)
 * to its zero-based index in the options array.
 */
export function findOptionIndex(val, options = []) {
  if (val === null || val === undefined) return -1;
  if (!Array.isArray(options) || options.length === 0) return -1;

  // Direct numeric index
  if (typeof val === "number" && Number.isInteger(val) && val >= 0 && val < options.length) {
    return val;
  }

  // Numeric string ("0", "1", "2")
  if (typeof val === "string" && /^\d+$/.test(val.trim())) {
    const parsed = parseInt(val.trim(), 10);
    if (parsed >= 0 && parsed < options.length) return parsed;
  }

  // Boolean or boolean string
  if (typeof val === "boolean" || (typeof val === "string" && /^(true|false)$/i.test(val.trim()))) {
    const boolStr = String(val).trim().toLowerCase();
    const idx = options.findIndex((opt) => String(opt).trim().toLowerCase() === boolStr);
    if (idx !== -1) return idx;
  }

  const cleanVal = String(val).trim();
  if (!cleanVal) return -1;

  // Single letter 'A', 'B', 'C', 'D'
  if (/^[A-Za-z]$/.test(cleanVal)) {
    const letterIdx = cleanVal.toUpperCase().charCodeAt(0) - 65;
    if (letterIdx >= 0 && letterIdx < options.length) return letterIdx;
  }

  // Prefix match: "Option A", "A.", "A)", "Option A. Stack"
  const prefixMatch = cleanVal.match(/^(?:option\s+)?([A-Za-z])[\.\:\)\s]+(.*)$/i);
  if (prefixMatch) {
    const letterIdx = prefixMatch[1].toUpperCase().charCodeAt(0) - 65;
    if (letterIdx >= 0 && letterIdx < options.length) return letterIdx;
    const remainder = prefixMatch[2].trim().toLowerCase();
    if (remainder) {
      const idx = options.findIndex((opt) => String(opt).trim().toLowerCase() === remainder);
      if (idx !== -1) return idx;
    }
  }

  // Exact case-insensitive match
  const lowerVal = cleanVal.toLowerCase();
  let idx = options.findIndex((opt) => String(opt).trim().toLowerCase() === lowerVal);
  if (idx !== -1) return idx;

  // If options themselves have prefixes like "A. Queue" and cleanVal is "Queue"
  idx = options.findIndex((opt) => {
    const optClean = String(opt).replace(/^(?:option\s+)?([A-Za-z])[\.\:\)\s]+/i, "").trim().toLowerCase();
    return optClean === lowerVal;
  });
  if (idx !== -1) return idx;

  // If cleanVal has prefix and options do not
  const valWithoutPrefix = cleanVal.replace(/^(?:option\s+)?([A-Za-z])[\.\:\)\s]+/i, "").trim().toLowerCase();
  if (valWithoutPrefix) {
    idx = options.findIndex((opt) => String(opt).trim().toLowerCase() === valWithoutPrefix);
    if (idx !== -1) return idx;
  }

  return -1;
}

/**
 * Resolves all correct option indices for a question.
 * Checks: correctIndices, correctAnswers, correctValues, correctIndex,
 * correctOption, correctAnswer, answer.
 */
export function resolveCorrectAnswerIndices(questionItem, options = []) {
  const opts = Array.isArray(options) && options.length ? options : (questionItem?.options || []);
  const resolved = new Set();

  if (!questionItem) return [];

  // 1. Array of answers (multi-select or set)
  const arraySources = [
    questionItem.correctIndices,
    questionItem.correctAnswers,
    questionItem.correctValues,
  ];

  for (const arr of arraySources) {
    if (Array.isArray(arr) && arr.length > 0) {
      for (const item of arr) {
        const idx = findOptionIndex(item, opts);
        if (idx !== -1) resolved.add(idx);
      }
    }
  }

  // 2. Single answer values
  const singleSources = [
    questionItem.correctIndex,
    questionItem.correctOption,
    questionItem.correctAnswer,
    questionItem.answer,
  ];

  for (const src of singleSources) {
    if (src !== undefined && src !== null && src !== "") {
      const idx = findOptionIndex(src, opts);
      if (idx !== -1) resolved.add(idx);
    }
  }

  return Array.from(resolved);
}

/**
 * Resolves all student selected option indices.
 * Checks: selectedIndices, selectedIndex, selectedAnswer, selectedOption, answers.
 */
export function resolveStudentAnswerIndices(studentAnswer, options = []) {
  const opts = Array.isArray(options) ? options : [];
  const resolved = new Set();

  if (studentAnswer === null || studentAnswer === undefined) {
    return [];
  }

  // If studentAnswer is an object containing answer fields
  if (typeof studentAnswer === "object" && !Array.isArray(studentAnswer)) {
    // Array fields
    const arraySources = [studentAnswer.selectedIndices, studentAnswer.answers];
    for (const arr of arraySources) {
      if (Array.isArray(arr) && arr.length > 0) {
        for (const item of arr) {
          const idx = findOptionIndex(item, opts);
          if (idx !== -1) resolved.add(idx);
        }
      }
    }

    // Single fields
    const singleSources = [
      studentAnswer.selectedIndex,
      studentAnswer.selectedOption,
      studentAnswer.selectedAnswer,
      studentAnswer.answer,
    ];
    for (const src of singleSources) {
      if (src !== undefined && src !== null && src !== "") {
        if (Array.isArray(src)) {
          for (const item of src) {
            const idx = findOptionIndex(item, opts);
            if (idx !== -1) resolved.add(idx);
          }
        } else {
          const idx = findOptionIndex(src, opts);
          if (idx !== -1) resolved.add(idx);
        }
      }
    }
    return Array.from(resolved);
  }

  // If studentAnswer is an array directly
  if (Array.isArray(studentAnswer)) {
    for (const item of studentAnswer) {
      const idx = findOptionIndex(item, opts);
      if (idx !== -1) resolved.add(idx);
    }
    return Array.from(resolved);
  }

  // If studentAnswer is a primitive (number, string, boolean)
  const idx = findOptionIndex(studentAnswer, opts);
  if (idx !== -1) resolved.add(idx);

  return Array.from(resolved);
}

/**
 * Evaluates a single question answer pair across all question types:
 * - Single-select
 * - Multi-select
 * - True/False
 * - Unanswered
 */
export function evaluateSingleQuestion(questionItem = {}, studentAnswer = null) {
  const questionText = questionItem.question ? String(questionItem.question).trim() : "Question";
  const options = Array.isArray(questionItem.options)
    ? questionItem.options.map((o) => String(o).trim())
    : [];

  const correctIndices = resolveCorrectAnswerIndices(questionItem, options);
  const selectedIndices = resolveStudentAnswerIndices(studentAnswer, options);

  // Determine question type
  const isTrueFalse =
    questionItem.questionType === "true_false" ||
    (options.length === 2 &&
      options.some((o) => o.toLowerCase() === "true") &&
      options.some((o) => o.toLowerCase() === "false"));

  const isMultiSelect =
    questionItem.questionType === "multi" ||
    questionItem.questionType === "multi_select" ||
    (Array.isArray(questionItem.correctAnswers) && questionItem.correctAnswers.length > 1) ||
    correctIndices.length > 1;

  // Unanswered detection
  const isUnanswered = selectedIndices.length === 0;

  let isCorrect = false;

  if (isUnanswered) {
    isCorrect = false;
  } else if (isMultiSelect) {
    // All correct options must be selected, and NO incorrect option selected
    if (correctIndices.length > 0 && selectedIndices.length === correctIndices.length) {
      const sortedCorrect = [...correctIndices].sort((a, b) => a - b);
      const sortedSelected = [...selectedIndices].sort((a, b) => a - b);
      isCorrect = sortedCorrect.every((val, idx) => val === sortedSelected[idx]);
    } else {
      isCorrect = false;
    }
  } else if (isTrueFalse) {
    // True/False comparison
    isCorrect = selectedIndices.length === 1 && correctIndices.includes(selectedIndices[0]);
  } else {
    // Standard Single-select
    isCorrect = selectedIndices.length === 1 && correctIndices.includes(selectedIndices[0]);
  }

  const primaryCorrectIndex = correctIndices.length > 0 ? correctIndices[0] : 0;
  const primarySelectedIndex = selectedIndices.length > 0 ? selectedIndices[0] : null;

  const correctOptionText = correctIndices.length > 0
    ? correctIndices.map((i) => options[i] || `Option ${i + 1}`).join(", ")
    : options[0] || "Option A";

  const selectedOptionText = isUnanswered
    ? "Unanswered"
    : selectedIndices.map((i) => options[i] || `Option ${i + 1}`).join(", ");

  const explanation =
    questionItem.explanation &&
    typeof questionItem.explanation === "string" &&
    questionItem.explanation.trim()
      ? questionItem.explanation.trim()
      : `The correct answer is "${correctOptionText}".`;

  return {
    questionId: questionItem.id || questionItem._id || "",
    question: questionText,
    questionType: isMultiSelect ? "multi" : isTrueFalse ? "true_false" : "single",
    options,
    correctIndices,
    correctIndex: primaryCorrectIndex,
    correctAnswer: isMultiSelect ? correctIndices.map((i) => options[i]) : correctOptionText,
    selectedIndices,
    selectedIndex: isMultiSelect ? selectedIndices : primarySelectedIndex,
    selectedAnswer: selectedOptionText,
    isCorrect,
    isUnanswered,
    explanation,
  };
}

/**
 * Scores a submitted quiz attempt.
 * Evaluates:
 * - isCorrect for each question
 * - total, correct, incorrect, unanswered, score, scorePercent (0.0 to 100.0)
 * - boundary comparison against threshold: isWeak = scorePercent < threshold
 * Note: scorePercent === 60.0 with threshold 60 is NOT weak (threshold met).
 */
export function scoreQuizAttempt({ answers, durationSec = null, threshold = DEFAULT_WEAK_TOPIC_THRESHOLD }) {
  if (!Array.isArray(answers) || answers.length === 0) {
    throw new Error("Answers array is required and must not be empty");
  }

  const cleanThreshold = sanitizeThreshold(threshold);
  const evaluatedAnswers = [];
  let correctCount = 0;
  let incorrectCount = 0;
  let unansweredCount = 0;
  const missedQuestions = [];

  for (let i = 0; i < answers.length; i++) {
    const a = answers[i] || {};
    const evaluated = evaluateSingleQuestion(a, a);

    if (evaluated.isCorrect) {
      correctCount += 1;
    } else if (evaluated.isUnanswered) {
      unansweredCount += 1;
    } else {
      incorrectCount += 1;
    }

    evaluatedAnswers.push(evaluated);

    if (!evaluated.isCorrect) {
      missedQuestions.push({
        questionIndex: i,
        question: evaluated.question,
        selectedOption: evaluated.selectedAnswer,
        correctOption: evaluated.correctAnswer,
        isUnanswered: evaluated.isUnanswered,
        explanation: evaluated.explanation,
      });
    }
  }

  const total = evaluatedAnswers.length;
  // Accuracy (%) = (Correct Answers / Total Questions) × 100
  const scorePercent = total > 0 ? Number(((correctCount / total) * 100).toFixed(1)) : 0;
  const isWeak = scorePercent < cleanThreshold;

  return {
    total,
    correct: correctCount,
    incorrect: incorrectCount,
    unanswered: unansweredCount,
    score: correctCount,
    scorePercent,
    accuracy: scorePercent,
    isWeak,
    thresholdUsed: cleanThreshold,
    durationSec: typeof durationSec === "number" ? Math.max(0, Math.round(durationSec)) : null,
    answers: evaluatedAnswers,
    missedQuestions,
  };
}

/**
 * Weak-Topic Detection across historical attempts.
 * Groups by topic and computes aggregate metrics with configurable threshold.
 */
export function detectWeakTopics(attempts = [], { threshold = DEFAULT_WEAK_TOPIC_THRESHOLD } = {}) {
  const cleanThreshold = sanitizeThreshold(threshold);

  if (!Array.isArray(attempts) || attempts.length === 0) {
    return {
      threshold: cleanThreshold,
      totalTopics: 0,
      weakTopicsCount: 0,
      topics: [],
      weakTopics: [],
    };
  }

  // Group by normalized topic name
  const topicMap = new Map();

  for (const att of attempts) {
    if (!att || !att.topic) continue;
    const normKey = String(att.topic).trim().toLowerCase();
    const displayName = String(att.topic).trim();

    if (!topicMap.has(normKey)) {
      topicMap.set(normKey, {
        topic: displayName,
        attemptsCount: 0,
        totalQuestions: 0,
        totalCorrect: 0,
        scores: [],
        attempts: [],
        missedQuestions: [],
      });
    }

    const entry = topicMap.get(normKey);
    entry.attemptsCount += 1;
    const tot = Number(att.total) || (Array.isArray(att.answers) ? att.answers.length : 0);
    const corr = Number(att.correct) || 0;
    entry.totalQuestions += tot;
    entry.totalCorrect += corr;

    const score = att.scorePercent != null
      ? Number(att.scorePercent)
      : tot > 0
      ? Number(((corr / tot) * 100).toFixed(2))
      : 0;
    entry.scores.push(score);
    entry.attempts.push(att);

    if (Array.isArray(att.answers)) {
      for (const ans of att.answers) {
        if (!ans.isCorrect && ans.question) {
          entry.missedQuestions.push({
            question: ans.question,
            correctOption: ans.options ? ans.options[ans.correctIndex] : "",
            explanation: ans.explanation || "",
          });
        }
      }
    }
  }

  const topicSummaries = [];

  for (const [, data] of topicMap.entries()) {
    const avgScore = data.totalQuestions > 0
      ? Number(((data.totalCorrect / data.totalQuestions) * 100).toFixed(2))
      : 0;

    const latestAttempt = data.attempts[data.attempts.length - 1] || {};
    const latestScore = data.scores[data.scores.length - 1] ?? avgScore;

    // Boundary check against threshold
    const isWeak = avgScore < cleanThreshold;
    const deficit = isWeak ? Number((cleanThreshold - avgScore).toFixed(2)) : 0;

    let status = "mastered";
    if (avgScore < cleanThreshold) {
      status = "weak";
    } else if (avgScore < cleanThreshold + 15) {
      status = "borderline";
    }

    // Unique missed concepts
    const seenQs = new Set();
    const uniqueMissed = [];
    for (const m of data.missedQuestions) {
      if (!seenQs.has(m.question)) {
        seenQs.add(m.question);
        uniqueMissed.push(m);
      }
    }

    topicSummaries.push({
      topic: data.topic,
      attemptsCount: data.attemptsCount,
      totalQuestions: data.totalQuestions,
      totalCorrect: data.totalCorrect,
      averageScorePercent: avgScore,
      latestScorePercent: latestScore,
      threshold: cleanThreshold,
      isWeak,
      deficit,
      status,
      missedConceptsCount: uniqueMissed.length,
      missedConcepts: uniqueMissed.slice(0, 5),
    });
  }

  // Sort: weak topics first, ordered by largest deficit descending
  topicSummaries.sort((a, b) => {
    if (a.isWeak && !b.isWeak) return -1;
    if (!a.isWeak && b.isWeak) return 1;
    return b.deficit - a.deficit || a.averageScorePercent - b.averageScorePercent;
  });

  const weakTopics = topicSummaries.filter((t) => t.isWeak);

  return {
    threshold: cleanThreshold,
    totalTopics: topicSummaries.length,
    weakTopicsCount: weakTopics.length,
    topics: topicSummaries,
    weakTopics,
  };
}

/**
 * Transparent, deterministic rule-based recommendation generator
 * Grounded in actual quiz score data and configurable threshold.
 */
export function generateQuizRecommendation({
  topic,
  scorePercent,
  threshold = DEFAULT_WEAK_TOPIC_THRESHOLD,
  total = 5,
  correct = 0,
  attemptId = null,
  subjectId = null,
  subjectName = "",
}) {
  const cleanThreshold = sanitizeThreshold(threshold);
  const score = Number(scorePercent) || 0;
  const deficit = Number((cleanThreshold - score).toFixed(1));
  const cleanTopic = String(topic || "General").trim();

  // RULE 1: Critical Weak Deficit (< 50%)
  if (score < 50) {
    return {
      ruleId: "RULE_QUIZ_CRITICAL_DEFICIT",
      ruleName: "Critical Topic Deficit",
      topic: cleanTopic,
      subjectId: subjectId || null,
      subjectName: subjectName || cleanTopic,
      priority: "high",
      recommendation: `Schedule an immediate 45-minute structured revision block on "${cleanTopic}" and review core principles before retaking the quiz.`,
      reason: `Quiz accuracy on "${cleanTopic}" is ${score}%, which is severely below the ${cleanThreshold}% proficiency threshold.`,
      evidence: `Score: ${correct}/${total} (${score}%) | Benchmark Threshold: ${cleanThreshold}% | Deficit: -${Math.abs(deficit)}%`,
      recommendedDuration: 45,
      status: "pending",
      quizAttemptId: attemptId,
    };
  }

  // RULE 2: Weak Topic Deficit (50% <= score < threshold)
  if (score < cleanThreshold) {
    return {
      ruleId: "RULE_QUIZ_WEAK_TOPIC",
      ruleName: "Topic Proficiency Shortfall",
      topic: cleanTopic,
      subjectId: subjectId || null,
      subjectName: subjectName || cleanTopic,
      priority: "medium",
      recommendation: `Dedicate a 30-minute revision session to "${cleanTopic}" focusing on missed questions, then attempt a targeted follow-up quiz.`,
      reason: `Quiz accuracy on "${cleanTopic}" is ${score}%, which is below the ${cleanThreshold}% mastery benchmark.`,
      evidence: `Score: ${correct}/${total} (${score}%) | Threshold: ${cleanThreshold}% | Deficit: -${Math.abs(deficit)}%`,
      recommendedDuration: 30,
      status: "pending",
      quizAttemptId: attemptId,
    };
  }

  // RULE 3: Borderline Threshold Met (threshold <= score < threshold + 15%)
  if (score < cleanThreshold + 15) {
    const margin = Number((score - cleanThreshold).toFixed(1));
    return {
      ruleId: "RULE_QUIZ_BORDERLINE_MASTERY",
      ruleName: "Near-Threshold Borderline Review",
      topic: cleanTopic,
      subjectId: subjectId || null,
      subjectName: subjectName || cleanTopic,
      priority: "low",
      recommendation: `Conduct a rapid 15-minute review of borderline concepts in "${cleanTopic}" to elevate retention from proficient to mastery.`,
      reason: `You met the ${cleanThreshold}% threshold with a score of ${score}%, but reviewing near-miss questions will solidify mastery.`,
      evidence: `Score: ${correct}/${total} (${score}%) | Threshold: ${cleanThreshold}% | Surplus: +${margin}%`,
      recommendedDuration: 15,
      status: "pending",
      quizAttemptId: attemptId,
    };
  }

  // RULE 4: Full Mastery Reinforcement (score >= threshold + 15%)
  return {
    ruleId: "RULE_QUIZ_MASTERY_REINFORCEMENT",
    ruleName: "Mastery & Retention Practice",
    topic: cleanTopic,
    subjectId: subjectId || null,
    subjectName: subjectName || cleanTopic,
    priority: "low",
    recommendation: `Mastery achieved in "${cleanTopic}"! Schedule a spaced-repetition check in 7 days to maintain retention.`,
    reason: `Exceptional quiz accuracy of ${score}% exceeds the ${cleanThreshold}% proficiency threshold.`,
    evidence: `Score: ${correct}/${total} (${score}%) | Threshold: ${cleanThreshold}% | Surplus: +${(score - cleanThreshold).toFixed(1)}%`,
    recommendedDuration: 10,
    status: "pending",
    quizAttemptId: attemptId,
  };
}

/**
 * Builds deterministic fallback verified MCQs for any given topic.
 * Uses topicQuizEngine for verified, non-repetitive, high-yield academic questions.
 */
export function generateFallbackVerifiedQuiz(topic = "General Study", count = 5, missedConcepts = []) {
  const cleanTopic = String(topic || "General Study").trim();
  const n = Math.min(Math.max(Number(count) || 5, 1), 20);

  let questions = generateTopicQuiz(cleanTopic, n);

  // If specific missed concepts were provided, inject targeted follow-up questions
  if (Array.isArray(missedConcepts) && missedConcepts.length > 0) {
    const injected = missedConcepts.slice(0, 3).map((concept, idx) => ({
      question: `Follow-up Revision: Regarding the concept "${concept.question || concept}": which analysis is correct?`,
      options: [
        `The scientifically verified solution: ${concept.correctOption || "Core rule of " + cleanTopic}`,
        `A common distractor that overlooks governing boundary conditions`,
        `An intuitive but mathematically flawed approximation`,
        `A misconception arising from confusing initial with steady-state behavior`,
      ],
      correctIndex: 0,
      explanation: `Targeted Follow-up Explanation: ${concept.explanation || "Re-testing key concept to close the identified deficit."}`,
    }));

    questions = [...injected, ...questions].slice(0, n);
  }

  return questions.slice(0, n);
}

function sanitizeThreshold(val) {
  const num = Number(val);
  if (isNaN(num) || !isFinite(num)) return DEFAULT_WEAK_TOPIC_THRESHOLD;
  return Math.min(Math.max(num, 1), 100);
}
