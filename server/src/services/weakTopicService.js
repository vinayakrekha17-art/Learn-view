import QuizAttempt from "../models/QuizAttempt.js";
import Task from "../models/Task.js";

export const DEFAULT_WEAK_TOPIC_THRESHOLD = 60; // Configurable 60% standard

export class WeakTopicService {
  /**
   * Automatically schedules 4-stage spaced repetition review tasks for a weak topic:
   * Stage 1: 1 day after identification
   * Stage 2: 3 days after Stage 1 (day 4)
   * Stage 3: 7 days after Stage 2 (day 11)
   * Stage 4: 14 days after Stage 3 (day 25)
   */
  static async scheduleSpacedRepetition(userId, { topic, subject = "General" } = {}) {
    if (!userId || !topic) return [];
    const cleanTopic = String(topic).trim();
    const cleanSubject = String(subject).trim();

    // Check if spaced repetition tasks already exist for this topic
    const existing = await Task.find({
      userId,
      topic: cleanTopic,
      origin: "spaced-repetition",
    }).lean();

    if (existing.length > 0) {
      return existing;
    }

    const intervals = [
      { stage: 1, days: 1, label: "Initial Recall & Flashcards", duration: 25 },
      { stage: 2, days: 4, label: "Core Concept Consolidation", duration: 30 },
      { stage: 3, days: 11, label: "Deep Application & Problem Solving", duration: 35 },
      { stage: 4, days: 25, label: "Mastery Assessment & Quiz", duration: 20 },
    ];

    const now = Date.now();
    const createdTasks = [];

    for (const item of intervals) {
      const dueDate = new Date(now + item.days * 24 * 60 * 60 * 1000);
      const task = await Task.create({
        userId,
        title: `Spaced Review Stage ${item.stage}: ${cleanTopic} (${cleanSubject})`,
        description: `Spaced repetition stage ${item.stage} (${item.label}). Scheduled ${item.days} days post-diagnostic to prevent memory decay.`,
        subject: cleanSubject,
        topic: cleanTopic,
        plannedDurationMinutes: item.duration,
        dueDate,
        priority: item.stage === 1 ? "high" : "medium",
        status: "Not Started",
        origin: "spaced-repetition",
      });
      createdTasks.push(task);
    }

    return createdTasks;
  }

  /**
   * Analyzes student quiz attempts to identify topics needing revision.
   */
  static async analyzeWeakTopics(userId, { threshold = DEFAULT_WEAK_TOPIC_THRESHOLD } = {}) {
    const attempts = await QuizAttempt.find({ userId }).sort({ createdAt: -1 });

    const topicMap = {};

    for (const att of attempts) {
      const topicName = (att.topic || "General Study").trim();
      if (!topicMap[topicName]) {
        topicMap[topicName] = {
          topic: topicName,
          subject: att.subject || "Engineering",
          attempts: [],
          totalQuestions: 0,
          totalCorrect: 0,
          repeatedMistakes: {},
        };
      }

      const total = att.total || (att.answers ? att.answers.length : 0);
      const correct = typeof att.correct === "number" ? att.correct : 0;
      const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;

      topicMap[topicName].attempts.push({
        attemptId: att._id,
        date: att.createdAt,
        total,
        correct,
        accuracy,
      });

      topicMap[topicName].totalQuestions += total;
      topicMap[topicName].totalCorrect += correct;

      // Track repeated incorrect answers
      if (Array.isArray(att.answers)) {
        for (const ans of att.answers) {
          if (ans.isCorrect === false || (typeof ans.correctIndex === "number" && ans.selectedIndex !== ans.correctIndex)) {
            const qKey = (ans.question || "").slice(0, 60);
            if (qKey) {
              topicMap[topicName].repeatedMistakes[qKey] = (topicMap[topicName].repeatedMistakes[qKey] || 0) + 1;
            }
          }
        }
      }
    }

    const analyzedTopics = [];
    const weakTopics = [];

    for (const [topicName, data] of Object.entries(topicMap)) {
      const latestAttempt = data.attempts[0];
      const previousAttempt = data.attempts[1] || null;
      const totalQuestions = data.totalQuestions;
      const overallAccuracy = totalQuestions > 0 ? Math.round((data.totalCorrect / totalQuestions) * 100) : 0;
      const latestAccuracy = latestAttempt.accuracy;

      // Distinguish evidence sufficiency: < 3 questions is insufficient
      const hasSufficientEvidence = totalQuestions >= 3;
      let masteryLevel = "insufficient_evidence";
      let reason = "";
      let isWeak = false;

      if (!hasSufficientEvidence) {
        masteryLevel = "insufficient_evidence";
        reason = `Evidence insufficient to estimate mastery (${totalQuestions} questions attempted; minimum 3 required).`;
      } else {
        const hasPersistentDifficulty = latestAccuracy < threshold && (previousAttempt ? previousAttempt.accuracy < threshold : true);
        const repeatedMistakeCount = Object.values(data.repeatedMistakes).filter(count => count > 1).length;

        if (latestAccuracy < threshold) {
          isWeak = true;
          masteryLevel = "needs_revision";
          if (hasPersistentDifficulty && data.attempts.length > 1) {
            reason = `Persistent difficulty: Latest quiz scored ${latestAccuracy}% (below ${threshold}% threshold) across ${data.attempts.length} attempts with repeated concept errors.`;
          } else {
            reason = `Latest quiz scored ${latestAccuracy}% (below ${threshold}% threshold). Immediate focused revision recommended.`;
          }
        } else if (latestAccuracy < 80) {
          masteryLevel = "progressing";
          reason = `Progressing: Scored ${latestAccuracy}%. Meets basic criteria but further practice will solidify mastery.`;
        } else {
          masteryLevel = "proficient";
          reason = `Proficient: Scored ${latestAccuracy}% demonstrating strong conceptual retention.`;
        }
      }

      const entry = {
        topic: topicName,
        subject: data.subject,
        measuredAccuracy: latestAccuracy,
        overallAccuracy,
        totalQuestions,
        attemptCount: data.attempts.length,
        hasSufficientEvidence,
        masteryLevel, // 'needs_revision' | 'progressing' | 'proficient' | 'insufficient_evidence'
        isWeak,
        reason,
        latestAttemptId: latestAttempt.attemptId,
        latestAttemptDate: latestAttempt.date,
        repeatedMistakeCount: Object.values(data.repeatedMistakes).filter(c => c > 1).length,
      };

      analyzedTopics.push(entry);
      if (isWeak) weakTopics.push(entry);
    }

    return {
      threshold,
      analyzedTopics,
      weakTopics,
      totalTopicsAssessed: analyzedTopics.length,
      weakTopicsCount: weakTopics.length,
    };
  }
}
