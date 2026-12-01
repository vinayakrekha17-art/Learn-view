import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import StudySession from "../../models/StudySession.js";
import Task from "../../models/Task.js";
import QuizAttempt from "../../models/QuizAttempt.js";
import StudyGoal from "../../models/StudyGoal.js";
import { WeakTopicService } from "../../services/weakTopicService.js";
import { RecommendationService } from "../../services/recommendationService.js";

const router = Router();
router.use(requireAuth);

// GET /api/v1/analytics - Multi-dimensional analytics based on historical records
router.get("/", async (req, res) => {
  try {
    const userId = req.userId;
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekStart = new Date(now);
    weekStart.setDate(weekStart.getDate() - 7);
    const monthStart = new Date(now);
    monthStart.setDate(monthStart.getDate() - 30);

    // 1. Sessions data
    const allSessions = await StudySession.find({ userId, status: "completed" }).sort({ date: 1, createdAt: 1 }).lean();
    const todaySessions = allSessions.filter(s => new Date(s.date || s.createdAt) >= todayStart);
    const weekSessions = allSessions.filter(s => new Date(s.date || s.createdAt) >= weekStart);
    const monthSessions = allSessions.filter(s => new Date(s.date || s.createdAt) >= monthStart);

    const todayRecordedSeconds = todaySessions.reduce((sum, s) => sum + (s.activeDurationSeconds || s.duration || 0), 0);
    const weeklyRecordedSeconds = weekSessions.reduce((sum, s) => sum + (s.activeDurationSeconds || s.duration || 0), 0);
    const monthlyRecordedSeconds = monthSessions.reduce((sum, s) => sum + (s.activeDurationSeconds || s.duration || 0), 0);

    const todayPlannedMinutes = todaySessions.reduce((sum, s) => sum + (s.plannedDurationMinutes || 30), 0);
    const weeklyPlannedMinutes = weekSessions.reduce((sum, s) => sum + (s.plannedDurationMinutes || 30), 0);

    // 2. Daily trend calculation for the last 7 days
    const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const dailyTrends = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const dStart = new Date(d.getFullYear(), d.getMonth(), d.getDate());
      const dEnd = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);

      const daySessions = allSessions.filter(s => {
        const sDate = new Date(s.date || s.createdAt);
        return sDate >= dStart && sDate <= dEnd;
      });

      const daySec = daySessions.reduce((sum, s) => sum + (s.activeDurationSeconds || s.duration || 0), 0);
      dailyTrends.push({
        date: dStart.toISOString().slice(0, 10),
        day: DAY_NAMES[dStart.getDay()],
        seconds: daySec,
        duration: daySec,
        hours: Number((daySec / 3600).toFixed(1)),
      });
    }

    // 3. Subject-wise study distribution
    const subjectDistribution = {};
    for (const s of allSessions) {
      const sub = s.subject || "General";
      const sec = s.activeDurationSeconds || s.duration || 0;
      subjectDistribution[sub] = (subjectDistribution[sub] || 0) + sec;
    }
    const totalAllSeconds = Object.values(subjectDistribution).reduce((a, b) => a + b, 0);
    const subjectDistributionList = Object.entries(subjectDistribution).map(([sub, sec]) => ({
      subject: sub,
      duration: sec,
      percentage: totalAllSeconds > 0 ? Math.round((sec / totalAllSeconds) * 100) : 0,
    }));

    // 4. Tasks completion
    const allTasks = await Task.find({ userId }).lean();
    const completedTasks = allTasks.filter(t => t.status === "Completed");
    const pendingTasks = allTasks.filter(t => t.status !== "Completed" && t.status !== "Skipped");
    const taskCompletionRate = allTasks.length > 0 ? Math.round((completedTasks.length / allTasks.length) * 100) : 0;

    // 5. Study goal progress
    const goal = await StudyGoal.findOne({ userId, active: true }).lean() || { weeklyTargetHours: 20 };
    const targetSeconds = (goal.weeklyTargetHours || 20) * 3600;
    const goalProgressPercent = targetSeconds > 0 ? Math.min(100, Math.round((weeklyRecordedSeconds / targetSeconds) * 100)) : 0;

    // 6. Weak topics (<60%)
    const { weakTopics, analyzedTopics } = await WeakTopicService.analyzeWeakTopics(userId);

    // 7. Subject accuracy breakdown
    const attempts = await QuizAttempt.find({ userId }).lean();
    const subjectStats = {};
    const topicStats = {};
    for (const att of attempts) {
      const sub = att.subject || "General";
      const top = att.topic || "Core Concept";

      if (!subjectStats[sub]) {
        subjectStats[sub] = { subject: sub, correct: 0, total: 0 };
      }
      subjectStats[sub].correct += (att.correct || 0);
      subjectStats[sub].total += (att.total || 0);

      if (!topicStats[top]) {
        topicStats[top] = { topic: top, subject: sub, correct: 0, total: 0, attempts: 0 };
      }
      topicStats[top].correct += (att.correct || 0);
      topicStats[top].total += (att.total || 0);
      topicStats[top].attempts += 1;
    }

    const subjectAccuracy = Object.values(subjectStats).map(s => ({
      subject: s.subject,
      accuracy: s.total > 0 ? Math.round((s.correct / s.total) * 100) : 0,
      totalQuestions: s.total,
    }));

    const topicAccuracy = Object.values(topicStats).map(t => ({
      topic: t.topic,
      subject: t.subject,
      accuracy: t.total > 0 ? Math.round((t.correct / t.total) * 100) : 0,
      totalQuestions: t.total,
      attempts: t.attempts,
    }));

    // 8. Before-and-after comparison check for topics with >= 2 attempts
    const multiAttemptTopics = Object.keys(topicStats).filter(t => topicStats[t].attempts >= 2);
    const comparisons = [];
    for (const top of multiAttemptTopics.slice(0, 10)) {
      try {
        const comp = await RecommendationService.getBeforeAndAfterComparison(userId, top);
        if (comp && comp.hasComparison) {
          comparisons.push({
            ...comp,
            subject: topicStats[top]?.subject || "General",
          });
        }
      } catch {
        // ignore
      }
    }

    // 8b. Action Effectiveness Report (Recommendations generated vs accepted vs completed vs dismissed, pre vs post accuracy, delta)
    const Recommendation = (await import("../../models/Recommendation.js")).default;
    const allRecs = await Recommendation.find({ userId }).lean();
    const recommendationsGenerated = allRecs.length;
    const recommendationsCompleted = allRecs.filter(r => r.status === "completed").length;
    const recommendationsDismissed = allRecs.filter(r => r.status === "skipped").length;
    const recommendationsAccepted = allRecs.filter(r => r.status !== "skipped").length;

    const summaryTable = comparisons.map(c => ({
      subject: c.subject || (topicStats[c.topic]?.subject) || "General",
      topic: c.topic,
      preScore: c.baselineAttempt?.accuracy ?? 0,
      postScore: c.followUpAttempt?.accuracy ?? 0,
      delta: c.deltaPercentagePoints,
      status: c.deltaPercentagePoints > 0 ? "Improved" : c.deltaPercentagePoints === 0 ? "Consistent" : "Needs Review",
      revisionCompleted: c.revisionCompleted,
    }));

    const actionEffectiveness = {
      recommendationsGenerated,
      recommendationsAccepted,
      recommendationsCompleted,
      recommendationsDismissed,
      effectivenessRate: recommendationsGenerated > 0 ? Math.round((recommendationsCompleted / recommendationsGenerated) * 100) : 0,
      summaryTable,
    };

    // 9. Study streak calculation
    const sessionDates = [...new Set(allSessions.map(s => new Date(s.date || s.createdAt).toDateString()))];
    let streak = 0;
    let checkDate = new Date(now);
    // If studied today or yesterday, count backwards
    const todayStr = checkDate.toDateString();
    checkDate.setDate(checkDate.getDate() - 1);
    const yesterdayStr = checkDate.toDateString();

    if (sessionDates.includes(todayStr) || sessionDates.includes(yesterdayStr)) {
      streak = 1;
      let cur = sessionDates.includes(todayStr) ? new Date(now) : checkDate;
      while (true) {
        cur.setDate(cur.getDate() - 1);
        if (sessionDates.includes(cur.toDateString())) {
          streak++;
        } else {
          break;
        }
      }
    }

    res.json({
      accomplishments: {
        todayRecordedSeconds,
        todayRecordedMinutes: Math.round(todayRecordedSeconds / 60),
        weeklyRecordedSeconds,
        weeklyRecordedHours: Number((weeklyRecordedSeconds / 3600).toFixed(1)),
        monthlyRecordedHours: Number((monthlyRecordedSeconds / 3600).toFixed(1)),
        plannedVsRecorded: {
          todayPlannedMinutes,
          todayRecordedMinutes: Math.round(todayRecordedSeconds / 60),
          weeklyPlannedMinutes,
          weeklyRecordedMinutes: Math.round(weeklyRecordedSeconds / 60),
        },
        completedTasksCount: completedTasks.length,
        pendingTasksCount: pendingTasks.length,
        taskCompletionRate,
        goalProgressPercent,
        weeklyTargetHours: goal.weeklyTargetHours || 20,
        streakDays: streak,
      },
      dailyTrends,
      subjectDistribution: subjectDistributionList,
      needsImprovement: {
        weakTopicsCount: weakTopics.length,
        weakTopics: weakTopics.map(w => ({
          topic: w.topic,
          subject: w.subject,
          measuredAccuracy: w.measuredAccuracy,
          reason: w.reason,
        })),
        topicsNeedingPractice: analyzedTopics.filter(t => t.masteryLevel === "progressing").map(t => ({
          topic: t.topic,
          subject: t.subject,
          accuracy: t.measuredAccuracy,
        })),
      },
      subjectAccuracy,
      topicAccuracy,
      comparisons,
      actionEffectiveness,
      totalQuizzesTaken: attempts.length,
    });
  } catch (err) {
    console.error("GET /analytics error:", err);
    res.status(500).json({ error: "Failed to generate progress analytics" });
  }
});

export default router;
