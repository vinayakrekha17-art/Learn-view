export function getStudyDays(sessions) {
  const dayTotals = {};

  sessions.forEach((session) => {
    const d = new Date(session.date);
    d.setHours(0, 0, 0, 0);
    const key = d.getTime();
    dayTotals[key] = (dayTotals[key] || 0) + session.duration;
  });

  return Object.entries(dayTotals)
    .filter(([, duration]) => duration > 0)
    .map(([time]) => Number(time))
    .sort((a, b) => a - b);
}

export function calculateStreaks(sessions) {
  const studyDays = getStudyDays(sessions);

  if (studyDays.length === 0) {
    return { currentStreak: 0, bestStreak: 0 };
  }

  const daySet = new Set(studyDays);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  let currentStreak = 0;
  let checkDate = null;

  if (daySet.has(today.getTime())) {
    checkDate = today.getTime();
  } else if (daySet.has(yesterday.getTime())) {
    checkDate = yesterday.getTime();
  }

  if (checkDate !== null) {
    while (daySet.has(checkDate)) {
      currentStreak++;
      checkDate -= 86400000;
    }
  }

  let bestStreak = 0;
  let run = 0;
  let prev = null;

  studyDays.forEach((day) => {
    if (prev !== null && day - prev === 86400000) {
      run++;
    } else {
      run = 1;
    }
    bestStreak = Math.max(bestStreak, run);
    prev = day;
  });

  return { currentStreak, bestStreak };
}
