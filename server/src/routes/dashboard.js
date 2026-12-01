import { Router } from "express";
import mongoose from "mongoose";
import { optionalAuth } from "../middleware/auth.js";
import StudySession from "../models/StudySession.js";
import Subject from "../models/Subject.js";
import Settings from "../models/Settings.js";
import { calculateStreaks } from "../utils/streak.js";
import {
  startOfDay,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  DAY_NAMES,
} from "../utils/dateHelpers.js";
import { localStore } from "../lib/localStore.js";

const router = Router();
router.use(optionalAuth);

function getUserFilter(req, base = {}) {
  if (req.userId) {
    return {
      ...base,
      $or: [{ userId: req.userId }, { userId: null }, { userId: { $exists: false } }],
    };
  }
  return base;
}

async function getSettings(userId) {
  if (mongoose.connection.readyState === 1) {
    let settings = await Settings.findOne(userId ? { userId } : {});
    if (!settings) {
      settings = await Settings.create({ userId: userId || null, dailyGoalHours: 6 });
    }
    return settings;
  }
  return localStore.getSettings(userId);
}

router.get("/today", async (req, res) => {
  try {
    const today = startOfDay();
    if (mongoose.connection.readyState === 1) {
      const filter = getUserFilter(req, { date: { $gte: today } });
      const sessions = await StudySession.find(filter).sort({ date: -1 });
      return res.json(sessions);
    }

    const sessions = localStore
      .getStudySessions(req.userId)
      .filter((s) => new Date(s.date) >= today);
    res.json(sessions);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/stats", async (req, res) => {
  try {
    const today = startOfDay();
    let todaySessions, allSessions, subjects, settings;

    if (mongoose.connection.readyState === 1) {
      const todayFilter = getUserFilter(req, { date: { $gte: today } });
      const allFilter = getUserFilter(req);
      [todaySessions, allSessions, subjects, settings] = await Promise.all([
        StudySession.find(todayFilter),
        StudySession.find(allFilter),
        Subject.find(allFilter),
        getSettings(req.userId),
      ]);
    } else {
      allSessions = localStore.getStudySessions(req.userId);
      todaySessions = allSessions.filter((s) => new Date(s.date) >= today);
      subjects = localStore.getSubjects(req.userId);
      settings = localStore.getSettings(req.userId);
    }

    const { currentStreak, bestStreak } = calculateStreaks(allSessions);
    const todayTotal = todaySessions.reduce((sum, s) => sum + (s.duration || 0), 0);
    const goalHours = settings.dailyGoalHours || 6;
    const goalSeconds = goalHours * 3600;

    res.json({
      todayTotal,
      currentStreak,
      bestStreak,
      subjectCount: subjects.length,
      sessionCount: todaySessions.length,
      dailyGoalHours: goalHours,
      goalProgress: todayTotal,
      goalTarget: goalSeconds,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put("/settings", async (req, res) => {
  try {
    const dailyGoalHours = Math.max(1, Math.min(24, Number(req.body.dailyGoalHours)));
    if (mongoose.connection.readyState === 1) {
      const settings = await getSettings(req.userId);
      settings.dailyGoalHours = dailyGoalHours;
      await settings.save();
      return res.json(settings);
    }

    const updated = localStore.updateSettings(req.userId, { dailyGoalHours });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/weekly", async (req, res) => {
  try {
    const weekStart = startOfWeek();
    const weekEnd = endOfWeek();
    let sessions;

    if (mongoose.connection.readyState === 1) {
      const filter = getUserFilter(req, { date: { $gte: weekStart, $lte: weekEnd } });
      sessions = await StudySession.find(filter);
    } else {
      sessions = localStore
        .getStudySessions(req.userId)
        .filter((s) => {
          const d = new Date(s.date);
          return d >= weekStart && d <= weekEnd;
        });
    }

    const dailyMap = {};
    for (let i = 0; i < 7; i++) {
      const d = new Date(weekStart);
      d.setDate(d.getDate() + i);
      dailyMap[d.getTime()] = {
        day: DAY_NAMES[d.getDay()],
        date: d.toISOString().split("T")[0],
        duration: 0,
      };
    }

    const subjectMap = {};
    sessions.forEach((s) => {
      const d = new Date(s.date);
      d.setHours(0, 0, 0, 0);
      if (dailyMap[d.getTime()]) {
        dailyMap[d.getTime()].duration += s.duration;
      }
      subjectMap[s.subject] = (subjectMap[s.subject] || 0) + s.duration;
    });

    const totalDuration = sessions.reduce((sum, s) => sum + s.duration, 0);
    const dailyTrend = Object.values(dailyMap);
    const subjectDistribution = Object.entries(subjectMap).map(([subject, duration]) => ({
      subject,
      duration,
      percentage: totalDuration > 0 ? Math.round((duration / totalDuration) * 100) : 0,
    }));

    res.json({ dailyTrend, subjectDistribution, totalDuration });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/monthly", async (req, res) => {
  try {
    const monthStart = startOfMonth();
    const monthEnd = endOfMonth();
    let sessions;

    if (mongoose.connection.readyState === 1) {
      const filter = getUserFilter(req, { date: { $gte: monthStart, $lte: monthEnd } });
      sessions = await StudySession.find(filter);
    } else {
      sessions = localStore
        .getStudySessions(req.userId)
        .filter((s) => {
          const d = new Date(s.date);
          return d >= monthStart && d <= monthEnd;
        });
    }

    const subjectMap = {};
    sessions.forEach((s) => {
      subjectMap[s.subject] = (subjectMap[s.subject] || 0) + s.duration;
    });

    const totalDuration = sessions.reduce((sum, s) => sum + s.duration, 0);
    const subjectRanking = Object.entries(subjectMap)
      .map(([subject, duration]) => ({ subject, duration }))
      .sort((a, b) => b.duration - a.duration);

    const weeklyBreakdown = [];
    const weeksInMonth = Math.ceil((monthEnd.getDate() - monthStart.getDate() + 1) / 7);
    for (let w = 0; w < weeksInMonth; w++) {
      const wStart = new Date(monthStart);
      wStart.setDate(wStart.getDate() + w * 7);
      const wEnd = new Date(wStart);
      wEnd.setDate(wEnd.getDate() + 6);
      if (wEnd > monthEnd) wEnd.setTime(monthEnd.getTime());

      const weekDuration = sessions
        .filter((s) => {
          const d = new Date(s.date);
          return d >= wStart && d <= wEnd;
        })
        .reduce((sum, s) => sum + s.duration, 0);

      weeklyBreakdown.push({ week: `Week ${w + 1}`, duration: weekDuration });
    }

    const dailyMap = {};
    sessions.forEach((s) => {
      const key = new Date(s.date).toISOString().split("T")[0];
      dailyMap[key] = (dailyMap[key] || 0) + s.duration;
    });
    const dailyTrend = Object.entries(dailyMap)
      .map(([date, duration]) => ({ date, duration }))
      .sort((a, b) => a.date.localeCompare(b.date));

    res.json({
      totalDuration,
      subjectRanking,
      weeklyBreakdown,
      dailyTrend,
      month: monthStart.toLocaleString("default", { month: "long" }),
      year: monthStart.getFullYear(),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/streak", async (req, res) => {
  try {
    let allSessions, settings;
    if (mongoose.connection.readyState === 1) {
      const allFilter = getUserFilter(req);
      allSessions = await StudySession.find(allFilter);
      settings = await getSettings(req.userId);
    } else {
      allSessions = localStore.getStudySessions(req.userId);
      settings = localStore.getSettings(req.userId);
    }

    const { currentStreak, bestStreak } = calculateStreaks(allSessions);
    const today = startOfDay();
    const todayTotal = allSessions
      .filter((s) => new Date(s.date) >= today)
      .reduce((sum, s) => sum + s.duration, 0);

    const goalHours = settings.dailyGoalHours || 6;
    res.json({
      currentStreak,
      bestStreak,
      dailyGoalHours: goalHours,
      todayTotal,
      goalTarget: goalHours * 3600,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/overview", async (req, res) => {
  try {
    const userId = req.userId || null;
    const now = new Date();
    const today = startOfDay();
    const weekAgo = new Date(now);
    weekAgo.setDate(weekAgo.getDate() - 7);

    // 1. Fetch sessions
    let allSessions = [];
    if (mongoose.connection.readyState === 1) {
      const allFilter = getUserFilter(req);
      allSessions = await StudySession.find(allFilter).sort({ date: -1, createdAt: -1 }).lean();
    } else {
      allSessions = localStore.getStudySessions(userId);
    }

    const todaySessions = allSessions.filter(s => new Date(s.date || s.createdAt) >= today);
    const weekSessions = allSessions.filter(s => new Date(s.date || s.createdAt) >= weekAgo);

    const todayRecordedSeconds = todaySessions.reduce((sum, s) => sum + (s.activeDurationSeconds || s.duration || 0), 0);
    const weeklyRecordedSeconds = weekSessions.reduce((sum, s) => sum + (s.activeDurationSeconds || s.duration || 0), 0);
    const completedSessionsCount = allSessions.filter(s => s.status === "completed" || s.duration > 0).length;

    // 2. Fetch tasks
    let pendingTasks = [];
    let completedTasksCount = 0;
    if (mongoose.connection.readyState === 1 && userId) {
      const Task = (await import("../models/Task.js")).default;
      const tasks = await Task.find({ userId }).sort({ priority: -1, dueDate: 1 }).lean();
      pendingTasks = tasks.filter(t => t.status !== "Completed" && t.status !== "Skipped");
      completedTasksCount = tasks.filter(t => t.status === "Completed").length;
    }

    // 3. Goal progress
    const settings = await getSettings(userId);
    const dailyGoalHours = settings.dailyGoalHours || 5;
    const weeklyTargetHours = dailyGoalHours * 5; // e.g. 25h/week
    const goalProgressPct = Math.min(100, Math.round((weeklyRecordedSeconds / (weeklyTargetHours * 3600)) * 100));

    // 4. Streaks
    const { currentStreak, bestStreak } = calculateStreaks(allSessions);

    // 5. Subject performance & quiz attempts
    let quizAttempts = [];
    let weakTopics = [];
    if (mongoose.connection.readyState === 1 && userId) {
      const QuizAttempt = (await import("../models/QuizAttempt.js")).default;
      quizAttempts = await QuizAttempt.find({ userId }).sort({ createdAt: -1 }).limit(10).lean();
      const { WeakTopicService } = await import("../services/weakTopicService.js");
      const analyzed = await WeakTopicService.analyzeWeakTopics(userId);
      weakTopics = analyzed.weakTopics;
    }

    const coreSubjects = ["Java", "DBMS", "Python"];
    const subjectPerformance = coreSubjects.map(subName => {
      const subSessions = allSessions.filter(s => (s.subject || "").toLowerCase() === subName.toLowerCase());
      const subSeconds = subSessions.reduce((sum, s) => sum + (s.activeDurationSeconds || s.duration || 0), 0);
      const subQuizzes = quizAttempts.filter(q => (q.subject || "").toLowerCase() === subName.toLowerCase());
      const subCorrect = subQuizzes.reduce((sum, q) => sum + (q.correct || 0), 0);
      const subTotal = subQuizzes.reduce((sum, q) => sum + (q.total || 0), 0);
      const accuracy = subTotal > 0 ? Math.round((subCorrect / subTotal) * 100) : 0;
      const subWeak = weakTopics.filter(w => (w.subject || "").toLowerCase() === subName.toLowerCase());

      return {
        subject: subName,
        studyHours: Number((subSeconds / 3600).toFixed(1)),
        accuracy,
        quizCount: subQuizzes.length,
        weakTopicCount: subWeak.length,
        status: accuracy >= 70 ? "Mastery" : accuracy >= 50 ? "Progressing" : subQuizzes.length > 0 ? "Needs Practice" : "Not Started",
      };
    });

    // 6. Recommendations & "My Next Action"
    let nextAction = null;
    let recommendations = [];
    if (mongoose.connection.readyState === 1 && userId) {
      const { RecommendationService } = await import("../services/recommendationService.js");
      recommendations = await RecommendationService.generateRecommendations(userId);
      if (recommendations.length > 0) {
        const topRec = recommendations[0];
        nextAction = {
          id: topRec._id,
          action: topRec.title,
          subject: topRec.subject,
          topic: topRec.topic,
          reason: topRec.reason,
          supportingEvidence: topRec.supportingEvidence,
          estimatedMinutes: topRec.estimatedDurationMinutes || 30,
          priority: topRec.priority || "high",
          nextStep: topRec.completionCriteria || "Begin focused review and verify retention with a practice quiz.",
          actionType: topRec.actionType,
          resourceTitle: topRec.suggestedResourceTitle,
          resourceUrl: topRec.suggestedResourceUrl,
        };
      }
    }

    // Fallback Next Action if no recommendation exists yet
    if (!nextAction) {
      if (weakTopics.length > 0) {
        const w = weakTopics[0];
        nextAction = {
          action: `Targeted Concept Revision: ${w.topic}`,
          subject: w.subject,
          topic: w.topic,
          reason: w.reason,
          supportingEvidence: `Measured accuracy is ${w.measuredAccuracy}% (under 60% threshold).`,
          estimatedMinutes: 25,
          priority: "high",
          nextStep: "Review core definitions and test understanding with a follow-up assessment.",
          actionType: "revise_weak_topic",
        };
      } else if (pendingTasks.length > 0) {
        const t = pendingTasks[0];
        nextAction = {
          action: `Resume Task: ${t.title}`,
          subject: t.subject || "General",
          topic: t.topic || "Core Practice",
          reason: "High-priority academic task scheduled for today.",
          supportingEvidence: `Estimated duration: ${t.plannedDurationMinutes || 30} minutes.`,
          estimatedMinutes: t.plannedDurationMinutes || 30,
          priority: t.priority || "medium",
          nextStep: "Start study session timer and complete task goals.",
          actionType: "complete_task",
        };
      } else {
        nextAction = {
          action: "Start Core Subject Exploration",
          subject: "Java",
          topic: "Inheritance",
          reason: "Establish your study baseline and assess topic mastery.",
          supportingEvidence: "Taking a preliminary quiz provides tailored recommendations.",
          estimatedMinutes: 20,
          priority: "medium",
          nextStep: "Launch a 5-question verified quiz or start a focused study session.",
          actionType: "take_quiz",
        };
      }
    }

    // 7. Recent learning activity
    const activityFeed = [];
    allSessions.slice(0, 5).forEach(s => {
      activityFeed.push({
        type: "session",
        title: `Studied ${s.subject || "Coursework"}: ${s.topic || "General"}`,
        subtitle: `${Math.round((s.activeDurationSeconds || s.duration || 0) / 60)} minutes focused study`,
        date: s.date || s.createdAt,
      });
    });
    quizAttempts.slice(0, 5).forEach(q => {
      activityFeed.push({
        type: "quiz",
        title: `Quiz: ${q.topic} (${q.subject})`,
        subtitle: `Scored ${q.correct}/${q.total} (${q.accuracy}%) - ${q.accuracy >= 60 ? "Passed" : "Needs Review"}`,
        date: q.createdAt,
      });
    });
    activityFeed.sort((a, b) => new Date(b.date) - new Date(a.date));

    res.json({
      metrics: {
        todaySeconds: todayRecordedSeconds,
        todayHours: Number((todayRecordedSeconds / 3600).toFixed(1)),
        weeklySeconds: weeklyRecordedSeconds,
        weeklyHours: Number((weeklyRecordedSeconds / 3600).toFixed(1)),
        completedSessionsCount,
        pendingTasksCount: pendingTasks.length,
        completedTasksCount,
        dailyGoalHours,
        weeklyTargetHours,
        goalProgressPct,
        streakDays: currentStreak,
        bestStreak,
        totalQuizzesTaken: quizAttempts.length,
      },
      nextAction,
      subjectPerformance,
      recentQuizResults: quizAttempts.slice(0, 5).map(q => ({
        id: q._id,
        subject: q.subject,
        topic: q.topic,
        score: `${q.correct}/${q.total}`,
        accuracy: q.accuracy,
        passed: q.accuracy >= 60,
        date: q.createdAt,
      })),
      weakTopics: weakTopics.map(w => ({
        topic: w.topic,
        subject: w.subject,
        accuracy: w.measuredAccuracy,
        reason: w.reason,
      })),
      recentActivity: activityFeed.slice(0, 8),
    });
  } catch (err) {
    console.error("GET /dashboard/overview error:", err);
    res.status(500).json({ error: "Failed to generate dashboard overview" });
  }
});

router.put("/settings", async (req, res) => {
  try {
    const { dailyGoalHours } = req.body || {};
    const val = Math.max(1, Math.min(24, Number(dailyGoalHours) || 6));

    if (mongoose.connection.readyState === 1) {
      const filter = req.userId ? { userId: req.userId } : {};
      const settings = await Settings.findOneAndUpdate(
        filter,
        { dailyGoalHours: val },
        { new: true, upsert: true }
      );
      return res.json(settings);
    }

    const updated = localStore.updateSettings(req.userId, { dailyGoalHours: val });
    res.json(updated);
  } catch (err) {
    console.error("Update settings error:", err);
    res.status(500).json({ error: err.message || "Failed to update settings" });
  }
});

export default router;
