import { Router } from "express";
import mongoose from "mongoose";
import { optionalAuth } from "../middleware/auth.js";
import StudySession from "../models/StudySession.js";
import { startOfWeek, endOfWeek, DAY_NAMES } from "../utils/dateHelpers.js";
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

function formatHours(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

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

    const subjectMap = {};
    const dayMap = {};

    sessions.forEach((s) => {
      subjectMap[s.subject] = (subjectMap[s.subject] || 0) + s.duration;
      const d = new Date(s.date);
      d.setHours(0, 0, 0, 0);
      const key = d.getTime();
      dayMap[key] = (dayMap[key] || 0) + s.duration;
    });

    const totalDuration = sessions.reduce((sum, s) => sum + s.duration, 0);
    const subjects = Object.entries(subjectMap)
      .map(([name, duration]) => ({ name, duration, hours: formatHours(duration) }))
      .sort((a, b) => b.duration - a.duration);

    let bestSubject = subjects[0]?.name || "N/A";
    let mostProductiveDay = "N/A";
    let maxDayDuration = 0;

    Object.entries(dayMap).forEach(([time, duration]) => {
      if (duration > maxDayDuration) {
        maxDayDuration = duration;
        const d = new Date(Number(time));
        mostProductiveDay = DAY_NAMES[d.getDay()];
      }
    });

    res.json({
      weekStart: weekStart.toISOString().split("T")[0],
      weekEnd: weekEnd.toISOString().split("T")[0],
      subjects,
      totalDuration,
      totalHours: formatHours(totalDuration),
      bestSubject,
      mostProductiveDay,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/monthly", async (req, res) => {
  try {
    const month = req.query.month ? parseInt(req.query.month) - 1 : new Date().getMonth();
    const year = req.query.year ? parseInt(req.query.year) : new Date().getFullYear();
    const monthStart = new Date(year, month, 1);
    monthStart.setHours(0, 0, 0, 0);
    const monthEnd = new Date(year, month + 1, 0);
    monthEnd.setHours(23, 59, 59, 999);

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
      .map(([name, duration]) => ({ name, duration, hours: formatHours(duration) }))
      .sort((a, b) => b.duration - a.duration)
      .map((item, index) => ({ rank: index + 1, ...item }));

    const weeksInMonth = Math.ceil(monthEnd.getDate() / 7);
    const weeklyBreakdown = [];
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

      weeklyBreakdown.push({
        week: `Week ${w + 1}`,
        duration: weekDuration,
        hours: formatHours(weekDuration),
      });
    }

    const monthName = monthStart.toLocaleString("default", { month: "long" });

    res.json({
      month: monthName,
      year,
      totalDuration,
      totalHours: formatHours(totalDuration),
      subjectRanking,
      weeklyBreakdown,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
