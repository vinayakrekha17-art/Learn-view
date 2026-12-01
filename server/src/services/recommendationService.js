import Task from "../models/Task.js";
import Recommendation from "../models/Recommendation.js";
import LearningResource from "../models/LearningResource.js";
import QuizAttempt from "../models/QuizAttempt.js";
import { WeakTopicService, DEFAULT_WEAK_TOPIC_THRESHOLD } from "./weakTopicService.js";

export class RecommendationService {
  /**
   * Generates explainable recommendations based on the 5-tier priority hierarchy.
   */
  static async generateRecommendations(userId, { availableMinutes = 45, threshold = DEFAULT_WEAK_TOPIC_THRESHOLD } = {}) {
    // 1. Weak topics assessment
    const { weakTopics, analyzedTopics } = await WeakTopicService.analyzeWeakTopics(userId, { threshold });

    // 2. Pending tasks
    const pendingTasks = await Task.find({
      userId,
      status: { $in: ["Not Started", "In Progress"] },
    }).sort({ priority: -1, dueDate: 1 }).lean();

    // 3. Existing active recommendations (prevent duplicates)
    const existingRecs = await Recommendation.find({
      userId,
      status: "pending",
    }).lean();
    const existingTopics = new Set(existingRecs.map(r => r.topic));

    const recommendations = [];

    // --- PRIORITY 1: Overdue or unfinished high-priority tasks ---
    const now = new Date();
    for (const task of pendingTasks) {
      const isOverdue = task.dueDate && new Date(task.dueDate) < now;
      if (isOverdue || task.priority === "high") {
        if (!existingTopics.has(task.topic || task.title)) {
          recommendations.push({
            userId,
            priorityTier: 1,
            priority: "high",
            actionType: "complete_task",
            title: `Resume ${isOverdue ? "Overdue" : "Urgent"} Task: ${task.title}`,
            subject: task.subject || "General",
            topic: task.topic || "Core Task",
            reason: isOverdue
              ? `Task was due on ${new Date(task.dueDate).toLocaleDateString()} and is currently incomplete.`
              : `High-priority study target awaiting completion.`,
            supportingEvidence: `Planned duration: ${task.plannedDurationMinutes || 30} minutes. Status: ${task.status}.`,
            estimatedDurationMinutes: task.plannedDurationMinutes || 30,
            completionCriteria: "Complete the task objectives and update status to Finished.",
            suggestedResourceId: null,
            status: "pending",
          });
        }
      }
    }

    // --- PRIORITY 2: Topics with persistent quiz difficulties (<60%) ---
    for (const weak of weakTopics) {
      if (!existingTopics.has(weak.topic)) {
        // Find verified learning resource for this topic
        const resource = await LearningResource.findOne({
          topic: new RegExp(`^${weak.topic}$`, "i"),
          isVerified: true,
        }).lean();

        recommendations.push({
          userId,
          priorityTier: 2,
          priority: "high",
          actionType: "revise_weak_topic",
          title: `Targeted Concept Revision: ${weak.topic}`,
          subject: weak.subject,
          topic: weak.topic,
          reason: weak.reason,
          supportingEvidence: `Latest quiz accuracy: ${weak.measuredAccuracy}% (passing threshold: ${threshold}%). Assessed across ${weak.attemptCount} attempt(s).`,
          estimatedDurationMinutes: Math.min(30, Number(availableMinutes) || 30),
          completionCriteria: `Read verified guide and complete a 5-question follow-up assessment.`,
          suggestedResourceId: resource ? resource._id : null,
          suggestedResourceTitle: resource ? resource.title : null,
          suggestedResourceUrl: resource ? resource.verifiedUrl : null,
          status: "pending",
        });

        // Also queue or auto-create a revision task if one doesn't exist
        const taskExists = await Task.findOne({
          userId,
          topic: weak.topic,
          status: { $in: ["Not Started", "In Progress"] },
        });
        if (!taskExists) {
          await Task.create({
            userId,
            title: `Revise ${weak.topic} (${weak.subject})`,
            description: `Focus on fundamentals and common mistakes. ${weak.reason}`,
            subject: weak.subject,
            topic: weak.topic,
            plannedDurationMinutes: 25,
            priority: "high",
            status: "Not Started",
            origin: "system-recommended",
          });
        }
      }
    }

    // --- PRIORITY 3: Short revision activities suited to available study time ---
    if (recommendations.length < 3) {
      for (const t of analyzedTopics) {
        if (t.masteryLevel === "progressing" && !existingTopics.has(t.topic)) {
          const resource = await LearningResource.findOne({
            topic: new RegExp(`^${t.topic}$`, "i"),
          }).lean();

          recommendations.push({
            userId,
            priorityTier: 3,
            priority: "medium",
            actionType: "practice_lab",
            title: `Solidify Understanding: ${t.topic}`,
            subject: t.subject,
            topic: t.topic,
            reason: `Current accuracy is ${t.measuredAccuracy}%. A short practice session will lock in core formulas and concepts.`,
            supportingEvidence: `Demonstrated ${t.overallAccuracy}% aggregate retention.`,
            estimatedDurationMinutes: Math.min(20, Number(availableMinutes) || 20),
            completionCriteria: "Review key definitions and solve 3 sample exercises.",
            suggestedResourceId: resource ? resource._id : null,
            suggestedResourceTitle: resource ? resource.title : null,
            suggestedResourceUrl: resource ? resource.verifiedUrl : null,
            status: "pending",
          });
          break;
        }
      }
    }

    // --- PRIORITY 4: Follow-up quizzes after revision ---
    // Check if user completed a revision task recently but hasn't taken a follow-up quiz
    const recentlyCompletedTasks = await Task.find({
      userId,
      status: "Completed",
      updatedAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
    }).sort({ updatedAt: -1 }).limit(3).lean();

    for (const ct of recentlyCompletedTasks) {
      if (ct.topic && !existingTopics.has(ct.topic)) {
        recommendations.push({
          userId,
          priorityTier: 4,
          priority: "medium",
          actionType: "follow_up_quiz",
          title: `Take Follow-up Quiz: ${ct.topic}`,
          subject: ct.subject,
          topic: ct.topic,
          reason: `You recently completed a revision task for ${ct.topic}. Take a quick 5-question follow-up assessment to verify retention.`,
          supportingEvidence: `Revision task "${ct.title}" completed on ${new Date(ct.updatedAt).toLocaleDateString()}.`,
          estimatedDurationMinutes: 10,
          completionCriteria: "Submit a follow-up quiz to measure pre-vs-post revision delta.",
          suggestedResourceId: null,
          status: "pending",
        });
      }
    }

    // Save newly generated recommendations to database (avoiding duplicates)
    for (const rec of recommendations) {
      await Recommendation.findOneAndUpdate(
        { userId, topic: rec.topic, actionType: rec.actionType, status: "pending" },
        rec,
        { upsert: true, new: true }
      );
    }

    const allCurrent = await Recommendation.find({ userId, status: "pending" })
      .sort({ priorityTier: 1, createdAt: -1 });

    return allCurrent;
  }

  /**
   * Compares earlier quiz score with follow-up quiz score for a topic.
   */
  static async getBeforeAndAfterComparison(userId, topic) {
    if (!topic) throw new Error("Topic required for before-and-after comparison");

    const attempts = await QuizAttempt.find({ userId, topic: new RegExp(`^${topic.trim()}$`, "i") })
      .sort({ createdAt: 1 }); // chronological order

    if (attempts.length < 2) {
      return {
        topic,
        hasComparison: false,
        message: attempts.length === 1
          ? "Only 1 quiz attempt found. Complete revision and take a follow-up quiz to see your before-and-after comparison."
          : "No quiz attempts found for this topic.",
      };
    }

    const baselineAttempt = attempts[0];
    const latestAttempt = attempts[attempts.length - 1];

    const baselineAccuracy = baselineAttempt.accuracy || Math.round((baselineAttempt.correct / baselineAttempt.total) * 100);
    const followUpAccuracy = latestAttempt.accuracy || Math.round((latestAttempt.correct / latestAttempt.total) * 100);
    const deltaPercentagePoints = followUpAccuracy - baselineAccuracy;

    // Check if student completed a revision task in between
    const completedTask = await Task.findOne({
      userId,
      topic: new RegExp(`^${topic.trim()}$`, "i"),
      status: "Completed",
    });

    let explanation = "";
    if (deltaPercentagePoints > 0) {
      explanation = `Accuracy increased from ${baselineAccuracy}% to ${followUpAccuracy}%, an improvement of +${deltaPercentagePoints} percentage points. Note: This descriptive comparison reflects quiz scores and does not alone prove revision caused the change.`;
    } else if (deltaPercentagePoints === 0) {
      explanation = `Score remained consistent at ${followUpAccuracy}%. Additional concept practice recommended.`;
    } else {
      explanation = `Score decreased by ${Math.abs(deltaPercentagePoints)} percentage points. Consider reviewing fundamentals or asking the AI assistant for clarification.`;
    }

    return {
      topic,
      hasComparison: true,
      baselineAttempt: {
        id: baselineAttempt._id,
        date: baselineAttempt.createdAt,
        total: baselineAttempt.total,
        correct: baselineAttempt.correct,
        accuracy: baselineAccuracy,
      },
      followUpAttempt: {
        id: latestAttempt._id,
        date: latestAttempt.createdAt,
        total: latestAttempt.total,
        correct: latestAttempt.correct,
        accuracy: followUpAccuracy,
      },
      deltaPercentagePoints,
      improved: deltaPercentagePoints > 0,
      revisionCompleted: !!completedTask,
      revisionTaskTitle: completedTask ? completedTask.title : null,
      explanation,
    };
  }
}
