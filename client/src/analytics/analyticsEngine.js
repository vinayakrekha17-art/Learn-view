// Learn Weave Analytics Engine
// Computes genuine statistical aggregates, subject distributions, temporal comparisons,
// and progress metrics from actual study sessions and student goals without fabrication.

export function formatDuration(seconds) {
  if (!seconds || seconds <= 0) return "0m";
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

export function toDateString(raw) {
  if (!raw) return "";
  const d = new Date(raw);
  if (isNaN(d.getTime())) return "";
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

// Calculate genuine habit streaks based on UNIQUE study dates (not individual sessions)
export function calculateStreaks(sessions = []) {
  if (!sessions || sessions.length === 0) {
    return { currentStreak: 0, bestStreak: 0, uniqueDatesCount: 0 };
  }

  const dateSet = new Set();
  sessions.forEach((s) => {
    const raw = s.date || s.createdAt || s.startedAt;
    const str = toDateString(raw);
    if (str) dateSet.add(str);
  });

  const sortedDates = Array.from(dateSet).sort();
  if (sortedDates.length === 0) {
    return { currentStreak: 0, bestStreak: 0, uniqueDatesCount: 0 };
  }

  // Calculate best historical streak
  let bestStreak = 1;
  let runningStreak = 1;

  for (let i = 1; i < sortedDates.length; i++) {
    const prev = new Date(sortedDates[i - 1]);
    const curr = new Date(sortedDates[i]);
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
    let checkDate = dateSet.has(todayStr) ? new Date(now) : yesterday;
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
  const now = new Date();
  const todayStr = toDateString(now);

  // Compute Monday through Sunday of current calendar week
  const currentDay = now.getDay();
  const daysSinceMonday = currentDay === 0 ? 6 : currentDay - 1; // Mon = 0, Sun = 6
  const mondayOfThisWeek = new Date(now);
  mondayOfThisWeek.setDate(now.getDate() - daysSinceMonday);
  mondayOfThisWeek.setHours(0, 0, 0, 0);

  const sundayOfThisWeek = new Date(mondayOfThisWeek);
  sundayOfThisWeek.setDate(mondayOfThisWeek.getDate() + 6);
  sundayOfThisWeek.setHours(23, 59, 59, 999);

  // Previous week Monday to Sunday
  const prevMonday = new Date(mondayOfThisWeek);
  prevMonday.setDate(mondayOfThisWeek.getDate() - 7);
  const prevSunday = new Date(mondayOfThisWeek);
  prevSunday.setMilliseconds(-1);

  // Weekly study goal: derived from registered subjects or settings
  const dailyGoalHours = settings.dailyGoalHours ?? 4;
  const weeklyGoalHours =
    subjects.length > 0
      ? subjects.reduce((sum, s) => sum + (Number(s.weeklyTarget) || 5), 0)
      : (settings.weeklyGoalHours ?? 20);

  // Filter sessions
  const todaySessions = sessions.filter((s) => toDateString(s.date || s.createdAt) === todayStr);

  const currentWeekSessions = sessions.filter((s) => {
    const sDate = new Date(s.date || s.createdAt);
    return sDate >= mondayOfThisWeek && sDate <= sundayOfThisWeek;
  });

  const prevWeekSessions = sessions.filter((s) => {
    const sDate = new Date(s.date || s.createdAt);
    return sDate >= prevMonday && sDate <= prevSunday;
  });

  // 1. Today's Summary
  const todayTotalSeconds = todaySessions.reduce((acc, s) => acc + (Number(s.duration || s.activeDurationSeconds) || 0), 0);
  const todayGoalSeconds = dailyGoalHours * 3600;
  const todayProgressPct = todayGoalSeconds > 0 ? Math.min(100, Math.round((todayTotalSeconds / todayGoalSeconds) * 100)) : 0;
  const todayRemainingSeconds = Math.max(0, todayGoalSeconds - todayTotalSeconds);

  // 2. Weekly Overview
  const weeklyTotalSeconds = currentWeekSessions.reduce((acc, s) => acc + (Number(s.duration || s.activeDurationSeconds) || 0), 0);
  const weeklyGoalSeconds = weeklyGoalHours * 3600;
  const weeklyProgressPct = weeklyGoalSeconds > 0 ? Math.min(100, Math.round((weeklyTotalSeconds / weeklyGoalSeconds) * 100)) : 0;
  const weeklyRemainingSeconds = Math.max(0, weeklyGoalSeconds - weeklyTotalSeconds);

  // Previous week total
  const prevWeekTotalSeconds = prevWeekSessions.reduce((acc, s) => acc + (Number(s.duration || s.activeDurationSeconds) || 0), 0);
  const weekDiffSeconds = weeklyTotalSeconds - prevWeekTotalSeconds;
  const weekDiffHours = (weekDiffSeconds / 3600).toFixed(1);
  const weekPercentChange = prevWeekTotalSeconds > 0
    ? Math.round(((weeklyTotalSeconds - prevWeekTotalSeconds) / prevWeekTotalSeconds) * 100)
    : weeklyTotalSeconds > 0 ? 100 : 0;

  // 3. Daily Study Trend (Monday through Sunday)
  const daysOfWeek = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const dailyDistribution = daysOfWeek.map((dayLabel, idx) => {
    const dayDate = new Date(mondayOfThisWeek);
    dayDate.setDate(mondayOfThisWeek.getDate() + idx);
    const dayDateStr = toDateString(dayDate);

    const matchingSessions = sessions.filter((s) => toDateString(s.date || s.createdAt) === dayDateStr);
    const duration = matchingSessions.reduce((acc, s) => acc + (Number(s.duration || s.activeDurationSeconds) || 0), 0);

    return {
      day: dayLabel,
      date: dayDateStr,
      hours: Number((duration / 3600).toFixed(1)),
      seconds: duration,
      sessionsCount: matchingSessions.length,
    };
  });

  const activeDaysThisWeek = dailyDistribution.filter((d) => d.seconds > 0).length;

  // 4. Streak Calculation from Unique Study Dates
  const { currentStreak, bestStreak } = calculateStreaks(sessions);

  // 5. Subject-Wise Analytics
  const subjectMap = {};
  subjects.forEach((sub) => {
    const targetHours = Number(sub.weeklyTarget) || 5;
    subjectMap[sub.name] = {
      id: sub.id || sub._id,
      name: sub.name,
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
    const subName = s.subjectName || s.subject || "General Study";
    if (!subjectMap[subName]) {
      subjectMap[subName] = {
        id: s.subjectId || "sub_other",
        name: subName,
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
    const dur = Number(s.duration || s.activeDurationSeconds) || 0;
    subjectMap[subName].currentWeekSeconds += dur;
    subjectMap[subName].sessionsCount += 1;
    const sDate = s.date || s.createdAt;
    if (!subjectMap[subName].lastStudiedDate || new Date(sDate) > new Date(subjectMap[subName].lastStudiedDate)) {
      subjectMap[subName].lastStudiedDate = sDate;
    }
  });

  // Accumulate prev week data
  prevWeekSessions.forEach((s) => {
    const subName = s.subjectName || s.subject || "General Study";
    if (subjectMap[subName]) {
      subjectMap[subName].prevWeekSeconds += Number(s.duration || s.activeDurationSeconds) || 0;
    }
  });

  // Accumulate all-time data
  sessions.forEach((s) => {
    const subName = s.subjectName || s.subject || "General Study";
    if (subjectMap[subName]) {
      subjectMap[subName].allTimeSeconds += Number(s.duration || s.activeDurationSeconds) || 0;
      const sDate = s.date || s.createdAt;
      if (!subjectMap[subName].lastStudiedDate || new Date(sDate) > new Date(subjectMap[subName].lastStudiedDate)) {
        subjectMap[subName].lastStudiedDate = sDate;
      }
    }
  });

  const subjectAnalytics = Object.values(subjectMap).map((sub) => {
    const studiedHours = Number((sub.currentWeekSeconds / 3600).toFixed(1));
    const targetHours = sub.weeklyTargetHours;
    const targetCompletionPct = targetHours > 0 ? Math.round((studiedHours / targetHours) * 100) : 0;
    const pctOfTotalStudyTime = weeklyTotalSeconds > 0 ? Math.round((sub.currentWeekSeconds / weeklyTotalSeconds) * 100) : 0;

    let status = "Not started";
    let statusColor = "slate";
    if (studiedHours === 0) {
      status = "Not started";
      statusColor = "slate";
    } else if (targetCompletionPct >= 100) {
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
      remainingHours: Math.max(0, Number((targetHours - studiedHours).toFixed(1))),
      surplusHours: Math.max(0, Number((studiedHours - targetHours).toFixed(1))),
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
    todaySessions,
    currentWeekSessions,
  };
}
