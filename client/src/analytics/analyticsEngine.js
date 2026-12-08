// Learn Weave Analytics Engine
// Computes genuine statistical aggregates, subject distributions, temporal comparisons,
// and progress metrics from actual study sessions and student goals without fabrication.

export function formatDuration(seconds) {
  if (!seconds || seconds <= 0) return "0m";
  if (seconds < 60) return `${Math.round(seconds)}s`;
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (hrs === 0) return `${mins}m`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

export function formatHoursDecimal(seconds) {
  if (!seconds || seconds <= 0) return "0.0";
  return (seconds / 3600).toFixed(1);
}

/**
 * Parses a date input safely into local Date without shifting YYYY-MM-DD by UTC offset.
 */
export function parseLocalDate(raw) {
  if (!raw) return null;
  if (raw instanceof Date) {
    return isNaN(raw.getTime()) ? null : new Date(raw.getTime());
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
    if (dateOnlyMatch) {
      const y = Number(dateOnlyMatch[1]);
      const m = Number(dateOnlyMatch[2]);
      const d = Number(dateOnlyMatch[3]);
      return new Date(y, m - 1, d);
    }
  }
  const parsed = new Date(raw);
  return isNaN(parsed.getTime()) ? null : parsed;
}

export function toDateString(raw) {
  const d = parseLocalDate(raw);
  if (!d) return "";
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function getSessionDurationSeconds(s) {
  return Math.max(0, Number(s?.activeDurationSeconds ?? s?.duration) || 0);
}

function isCompletedStudySession(s) {
  if (!s) return false;
  if (s.status === "abandoned" || s.status === "active" || s.status === "paused") {
    return false;
  }
  return getSessionDurationSeconds(s) > 0;
}

function deduplicateSessions(sessions = []) {
  const seenIds = new Set();
  const clean = [];
  for (const s of sessions) {
    if (!isCompletedStudySession(s)) continue;
    const rawId = s.id || s._id;
    if (rawId) {
      const key = String(rawId);
      if (seenIds.has(key)) continue;
      seenIds.add(key);
    }
    clean.push(s);
  }
  return clean;
}

// Calculate genuine habit streaks based on UNIQUE study dates (not individual sessions)
export function calculateStreaks(sessions = []) {
  const validSessions = deduplicateSessions(sessions);
  if (validSessions.length === 0) {
    return { currentStreak: 0, bestStreak: 0, uniqueDatesCount: 0 };
  }

  const dateSet = new Set();
  validSessions.forEach((s) => {
    const raw = s.date || s.createdAt || s.startedAt;
    const str = toDateString(raw);
    if (str) dateSet.add(str);
  });

  const sortedDates = Array.from(dateSet).sort();
  if (sortedDates.length === 0) {
    return { currentStreak: 0, bestStreak: 0, uniqueDatesCount: 0 };
  }

  // Calculate best historical streak using local midnight comparisons
  let bestStreak = 1;
  let runningStreak = 1;

  for (let i = 1; i < sortedDates.length; i++) {
    const prev = parseLocalDate(sortedDates[i - 1]);
    const curr = parseLocalDate(sortedDates[i]);
    const diffDays = Math.round((curr - prev) / (1000 * 60 * 60 * 24));

    if (diffDays === 1) {
      runningStreak++;
      if (runningStreak > bestStreak) bestStreak = runningStreak;
    } else if (diffDays > 1) {
      runningStreak = 1;
    }
  }

  // Calculate current streak relative to today
  const now = new Date();
  const todayStr = toDateString(now);

  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = toDateString(yesterday);

  let currentStreak = 0;
  if (dateSet.has(todayStr) || dateSet.has(yesterdayStr)) {
    let checkDate = dateSet.has(todayStr) ? new Date(now.getFullYear(), now.getMonth(), now.getDate()) : new Date(yesterday.getFullYear(), yesterday.getMonth(), yesterday.getDate());
    while (true) {
      const key = toDateString(checkDate);
      if (dateSet.has(key)) {
        currentStreak++;
        checkDate.setDate(checkDate.getDate() - 1);
      } else {
        break;
      }
    }
  }

  return {
    currentStreak,
    bestStreak: Math.max(bestStreak, currentStreak),
    uniqueDatesCount: sortedDates.length,
  };
}

export function computeAnalytics(sessions = [], subjects = [], _goals = [], settings = {}) {
  const validSessions = deduplicateSessions(sessions);
  const now = new Date();
  const todayStr = toDateString(now);

  // Compute Monday through Sunday of current calendar week (local time)
  const currentDay = now.getDay();
  const daysSinceMonday = currentDay === 0 ? 6 : currentDay - 1; // Mon = 0, Sun = 6
  const mondayOfThisWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysSinceMonday);
  mondayOfThisWeek.setHours(0, 0, 0, 0);

  const sundayOfThisWeek = new Date(mondayOfThisWeek);
  sundayOfThisWeek.setDate(mondayOfThisWeek.getDate() + 6);
  sundayOfThisWeek.setHours(23, 59, 59, 999);

  // Previous week Monday to Sunday (local time)
  const prevMonday = new Date(mondayOfThisWeek);
  prevMonday.setDate(mondayOfThisWeek.getDate() - 7);
  const prevSunday = new Date(mondayOfThisWeek);
  prevSunday.setMilliseconds(-1);

  // Weekly study goal: derived from registered subjects if present, else user's configured goal
  const dailyGoalHours = settings.dailyGoalHours ?? 4;
  const weeklyGoalHours =
    subjects.length > 0
      ? subjects.reduce((sum, s) => {
          const wt = Number(s.weeklyTarget);
          return sum + (Number.isFinite(wt) && wt > 0 ? wt : 5);
        }, 0)
      : Number(settings.weeklyGoalHours ?? 0);

  // Filter sessions consistently via local date parsing
  const todaySessions = validSessions.filter(
    (s) => toDateString(s.date || s.createdAt || s.startedAt) === todayStr
  );

  const currentWeekSessions = validSessions.filter((s) => {
    const sDate = parseLocalDate(s.date || s.createdAt || s.startedAt);
    return sDate && sDate >= mondayOfThisWeek && sDate <= sundayOfThisWeek;
  });

  const prevWeekSessions = validSessions.filter((s) => {
    const sDate = parseLocalDate(s.date || s.createdAt || s.startedAt);
    return sDate && sDate >= prevMonday && sDate <= prevSunday;
  });

  // 1. Today's Summary
  const todayTotalSeconds = todaySessions.reduce((acc, s) => acc + getSessionDurationSeconds(s), 0);
  const todayGoalSeconds = dailyGoalHours * 3600;
  const todayProgressPct = todayGoalSeconds > 0 ? Math.min(100, Math.round((todayTotalSeconds / todayGoalSeconds) * 100)) : 0;
  const todayRemainingSeconds = Math.max(0, todayGoalSeconds - todayTotalSeconds);

  // 2. Weekly Overview
  const weeklyTotalSeconds = currentWeekSessions.reduce((acc, s) => acc + getSessionDurationSeconds(s), 0);
  const weeklyGoalSeconds = weeklyGoalHours * 3600;
  const weeklyProgressPct = weeklyGoalSeconds > 0 ? Math.min(100, Math.round((weeklyTotalSeconds / weeklyGoalSeconds) * 100)) : 0;
  const weeklyRemainingSeconds = Math.max(0, weeklyGoalSeconds - weeklyTotalSeconds);

  // Previous week total & mathematically valid percentage change
  const prevWeekTotalSeconds = prevWeekSessions.reduce((acc, s) => acc + getSessionDurationSeconds(s), 0);
  const weekDiffSeconds = weeklyTotalSeconds - prevWeekTotalSeconds;
  const weekDiffHours = (weekDiffSeconds / 3600).toFixed(1);
  const weekPercentChange =
    prevWeekTotalSeconds > 0
      ? Math.round(((weeklyTotalSeconds - prevWeekTotalSeconds) / prevWeekTotalSeconds) * 100)
      : null;

  // 3. Daily Study Trend (Monday through Sunday)
  const daysOfWeek = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const dailyDistribution = daysOfWeek.map((dayLabel, idx) => {
    const dayDate = new Date(mondayOfThisWeek);
    dayDate.setDate(mondayOfThisWeek.getDate() + idx);
    const dayDateStr = toDateString(dayDate);

    const matchingSessions = currentWeekSessions.filter(
      (s) => toDateString(s.date || s.createdAt || s.startedAt) === dayDateStr
    );
    const duration = matchingSessions.reduce((acc, s) => acc + getSessionDurationSeconds(s), 0);

    return {
      day: dayLabel,
      date: dayDateStr,
      hours: Number((duration / 3600).toFixed(2)),
      seconds: duration,
      sessionsCount: matchingSessions.length,
    };
  });

  const activeDaysThisWeek = dailyDistribution.filter((d) => d.seconds > 0).length;

  // 4. Streak Calculation from Unique Study Dates
  const { currentStreak, bestStreak } = calculateStreaks(validSessions);

  // 5. Subject-Wise Analytics (case-insensitive matching to prevent duplicate phantom entries)
  const subjectMap = {};
  const subjectKeyLookup = {};

  subjects.forEach((sub) => {
    const cleanName = String(sub.name || "").trim();
    if (!cleanName) return;
    const key = cleanName.toLowerCase();
    const wt = Number(sub.weeklyTarget);
    const targetHours = Number.isFinite(wt) && wt > 0 ? wt : 5;
    subjectKeyLookup[key] = cleanName;
    subjectMap[key] = {
      id: sub.id || sub._id,
      name: cleanName,
      color: sub.color || "#6366f1",
      code: sub.code || "",
      weeklyTargetHours: targetHours,
      targetHours,
      currentWeekSeconds: 0,
      prevWeekSeconds: 0,
      allTimeSeconds: 0,
      sessionsCount: 0,
      lastStudiedDate: null,
    };
  });

  // Accumulate current week data
  currentWeekSessions.forEach((s) => {
    const rawSubName = String(s.subjectName || s.subject || "General Study").trim() || "General Study";
    const key = rawSubName.toLowerCase();
    if (!subjectMap[key]) {
      subjectMap[key] = {
        id: s.subjectId || `sub_${key.replace(/[^a-z0-9]/g, "_")}`,
        name: rawSubName,
        color: "#94a3b8",
        code: "",
        weeklyTargetHours: 5,
        targetHours: 5,
        currentWeekSeconds: 0,
        prevWeekSeconds: 0,
        allTimeSeconds: 0,
        sessionsCount: 0,
        lastStudiedDate: null,
      };
    }
    const dur = getSessionDurationSeconds(s);
    subjectMap[key].currentWeekSeconds += dur;
    subjectMap[key].sessionsCount += 1;
    const sDate = s.date || s.createdAt || s.startedAt;
    if (!subjectMap[key].lastStudiedDate || parseLocalDate(sDate) > parseLocalDate(subjectMap[key].lastStudiedDate)) {
      subjectMap[key].lastStudiedDate = sDate;
    }
  });

  // Accumulate prev week data
  prevWeekSessions.forEach((s) => {
    const rawSubName = String(s.subjectName || s.subject || "General Study").trim() || "General Study";
    const key = rawSubName.toLowerCase();
    if (subjectMap[key]) {
      subjectMap[key].prevWeekSeconds += getSessionDurationSeconds(s);
    }
  });

  // Accumulate all-time data
  validSessions.forEach((s) => {
    const rawSubName = String(s.subjectName || s.subject || "General Study").trim() || "General Study";
    const key = rawSubName.toLowerCase();
    if (subjectMap[key]) {
      subjectMap[key].allTimeSeconds += getSessionDurationSeconds(s);
      const sDate = s.date || s.createdAt || s.startedAt;
      if (!subjectMap[key].lastStudiedDate || parseLocalDate(sDate) > parseLocalDate(subjectMap[key].lastStudiedDate)) {
        subjectMap[key].lastStudiedDate = sDate;
      }
    }
  });

  const subjectAnalytics = Object.values(subjectMap).map((sub) => {
    const exactStudiedHours = sub.currentWeekSeconds / 3600;
    const studiedHours = Number(exactStudiedHours.toFixed(1));
    const targetHours = sub.weeklyTargetHours;
    const targetSeconds = targetHours * 3600;
    const targetCompletionPct =
      targetSeconds > 0
        ? Math.min(100, Math.round((sub.currentWeekSeconds / targetSeconds) * 100))
        : 0;
    const pctOfTotalStudyTime =
      weeklyTotalSeconds > 0
        ? Math.round((sub.currentWeekSeconds / weeklyTotalSeconds) * 100)
        : 0;

    let status = "Not started";
    let statusColor = "slate";
    if (sub.currentWeekSeconds === 0) {
      status = "Not started";
      statusColor = "slate";
    } else if (sub.currentWeekSeconds >= targetSeconds) {
      status = "Target achieved";
      statusColor = "emerald";
    } else if (targetCompletionPct >= 50) {
      status = "In progress";
      statusColor = "blue";
    } else {
      status = "Needs attention";
      statusColor = "amber";
    }

    return {
      id: sub.id,
      name: sub.name,
      color: sub.color,
      code: sub.code,
      totalSeconds: sub.currentWeekSeconds,
      studiedHours,
      targetHours,
      weeklyTarget: targetHours,
      targetCompletionPct,
      remainingHours: Math.max(0, Number((targetHours - exactStudiedHours).toFixed(1))),
      surplusHours: Math.max(0, Number((exactStudiedHours - targetHours).toFixed(1))),
      sessionsCount: sub.sessionsCount,
      pctOfTotalStudyTime,
      lastStudiedDate: sub.lastStudiedDate,
      status,
      statusColor,
    };
  });

  const subjectsWithTargets = [...subjectAnalytics].sort((a, b) => b.totalSeconds - a.totalSeconds);
  const mostStudiedSubject = subjectsWithTargets.length > 0 && subjectsWithTargets[0].totalSeconds > 0 ? subjectsWithTargets[0] : null;
  const leastStudiedSubject = subjectsWithTargets.length > 0 ? subjectsWithTargets[subjectsWithTargets.length - 1] : null;
  const attentionSubjects = subjectAnalytics
    .filter((s) => s.targetCompletionPct < 50)
    .sort((a, b) => a.targetCompletionPct - b.targetCompletionPct);

  return {
    today: {
      totalSeconds: todayTotalSeconds,
      formattedTotal: formatDuration(todayTotalSeconds),
      totalHours: (todayTotalSeconds / 3600).toFixed(1),
      goalHours: dailyGoalHours,
      goalSeconds: todayGoalSeconds,
      progressPct: todayProgressPct,
      remainingSeconds: todayRemainingSeconds,
      formattedRemaining: formatDuration(todayRemainingSeconds),
      remainingHours: (todayRemainingSeconds / 3600).toFixed(1),
      sessionsCount: todaySessions.length,
      currentStreak,
      bestStreak,
    },
    weekly: {
      totalSeconds: weeklyTotalSeconds,
      formattedTotal: formatDuration(weeklyTotalSeconds),
      totalHours: (weeklyTotalSeconds / 3600).toFixed(1),
      goalHours: weeklyGoalHours,
      goalSeconds: weeklyGoalSeconds,
      progressPct: weeklyProgressPct,
      remainingSeconds: weeklyRemainingSeconds,
      formattedRemaining: formatDuration(weeklyRemainingSeconds),
      remainingHours: (weeklyRemainingSeconds / 3600).toFixed(1),
      sessionsCount: currentWeekSessions.length,
      activeDaysThisWeek,
      dailyDistribution,
      prevWeekTotalHours: (prevWeekTotalSeconds / 3600).toFixed(1),
      weekDiffHours,
      weekPercentChange,
      isIncreasing: weekDiffSeconds >= 0,
      mostStudiedSubject,
      leastStudiedSubject,
    },
    subjects: subjectAnalytics,
    attentionSubjects,
    todaySessions,
    currentWeekSessions,
  };
}
