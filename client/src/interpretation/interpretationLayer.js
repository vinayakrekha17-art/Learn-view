// Learn Weave Interpretation Layer
// Translates statistical analytics into understandable, contextualized explanations
// structured around: DATA -> INTERPRETATION -> CONTEXT -> RECOMMENDED ACTION

export function generateInterpretations(analytics) {
  if (!analytics) return [];

  const { weekly, subjects = [], attentionSubjects = [] } = analytics;
  const interpretations = [];

  // 1. Overall Weekly Goal Interpretation
  if (weekly.goalHours > 0 && weekly.progressPct >= 100) {
    interpretations.push({
      id: "interp_weekly_goal",
      category: "Weekly Goal",
      type: "success",
      icon: "🎯",
      data: `Total study time: ${weekly.totalHours} hours (Target: ${weekly.goalHours} hours)`,
      interpretation: "You have successfully achieved your weekly study goal.",
      context: `You are currently at ${weekly.progressPct}% completion, exceeding your target by ${(weekly.totalHours - weekly.goalHours).toFixed(1)} hours.`,
      action: "Maintain your study consistency with light revision or deepen conceptual notes."
    });
  } else if (weekly.progressPct >= 80) {
    interpretations.push({
      id: "interp_weekly_goal",
      category: "Weekly Goal",
      type: "positive",
      icon: "🎯",
      data: `Total study time: ${weekly.totalHours} hours of ${weekly.goalHours} hours goal`,
      interpretation: "You are close to reaching your weekly study goal.",
      context: `You have completed ${weekly.progressPct}% of your target, with ${weekly.remainingHours} hours remaining.`,
      action: `A final study block of ${weekly.remainingHours} hours will secure 100% of your weekly target.`
    });
  } else {
    interpretations.push({
      id: "interp_weekly_goal",
      category: "Weekly Goal",
      type: "warning",
      icon: "🎯",
      data: `Total study time: ${weekly.totalHours} hours studied of ${weekly.goalHours} hours goal`,
      interpretation: `You have completed ${weekly.progressPct}% of your weekly study goal.`,
      context: `Your target is ${weekly.goalHours} hours this week. You need ${weekly.remainingHours} more hours to reach your goal.`,
      action: `Consider planning additional study blocks over the remaining days to cover the ${weekly.remainingHours}-hour shortfall.`
    });
  }

  // 2. Week-over-Week Momentum Interpretation
  if (Number(weekly.prevWeekTotalHours) > 0) {
    const diff = Number(weekly.weekDiffHours);
    if (diff > 0) {
      interpretations.push({
        id: "interp_momentum",
        category: "Study Trend",
        type: "positive",
        icon: "📈",
        data: `Current week: ${weekly.totalHours}h vs Previous week: ${weekly.prevWeekTotalHours}h`,
        interpretation: `Your study time increased compared with last week (+${diff} hours, +${weekly.weekPercentChange}%).`,
        context: "Your study engagement is trending upward, showing positive momentum.",
        action: "Continue your current study pattern and maintain scheduled sessions."
      });
    } else if (diff < 0) {
      interpretations.push({
        id: "interp_momentum",
        category: "Study Trend",
        type: "warning",
        icon: "📉",
        data: `Current week: ${weekly.totalHours}h vs Previous week: ${weekly.prevWeekTotalHours}h`,
        interpretation: `Your study time decreased by ${Math.abs(diff)} hours compared with last week.`,
        context: "Your overall study output dropped relative to your previous week's baseline.",
        action: "Schedule a dedicated 45-minute recovery session tomorrow to get back on track."
      });
    }
  }

  // 3. Subject-Specific Interpretations (Prioritizing Shortfalls and Surpluses)
  // Check critical shortfall subjects
  const criticalSubject = attentionSubjects[0];
  if (criticalSubject && criticalSubject.targetCompletionPct < 50) {
    interpretations.push({
      id: `interp_sub_${criticalSubject.id}`,
      category: "Subject Priority",
      type: "danger",
      icon: "⚠️",
      data: `${criticalSubject.name} study time: ${criticalSubject.studiedHours} hours (Target: ${criticalSubject.targetHours}h)`,
      interpretation: `You spent less study time on ${criticalSubject.name} than on your other subjects.`,
      context: `You have completed ${criticalSubject.targetCompletionPct}% of your ${criticalSubject.name} target. You have ${criticalSubject.remainingHours} hours remaining.`,
      action: `Consider allocating 1 to 2 additional hours to ${criticalSubject.name} tomorrow.`
    });
  }

  // Check exceeded subject
  const exceededSubject = subjects.find((s) => s.targetCompletionPct >= 100);
  if (exceededSubject) {
    interpretations.push({
      id: `interp_exceeded_${exceededSubject.id}`,
      category: "Subject Achievement",
      type: "success",
      icon: "🌟",
      data: `${exceededSubject.name} study time: ${exceededSubject.studiedHours} hours (Target: ${exceededSubject.targetHours}h)`,
      interpretation: `You have exceeded your ${exceededSubject.name} weekly target by ${exceededSubject.surplusHours} hours.`,
      context: `You achieved ${exceededSubject.targetCompletionPct}% of your target (${exceededSubject.studiedHours}h vs ${exceededSubject.targetHours}h).`,
      action: `Your ${exceededSubject.name} preparation is strong. You may safely redirect study hours to deficit subjects.`
    });
  }

  // 4. Study Consistency & Distribution Interpretation
  if (weekly.activeDaysThisWeek <= 2 && Number(weekly.totalHours) >= 5) {
    interpretations.push({
      id: "interp_consistency",
      category: "Study Consistency",
      type: "warning",
      icon: "🗓️",
      data: `Study hours are concentrated across only ${weekly.activeDaysThisWeek} days this week`,
      interpretation: "Your study sessions are irregular this week.",
      context: "Cramming large study blocks into few days reduces long-term conceptual retention.",
      action: "Consider distributing your study time across more days (e.g. 1-2 hours daily) rather than long infrequent sessions."
    });
  } else if (weekly.activeDaysThisWeek >= 5) {
    interpretations.push({
      id: "interp_consistency",
      category: "Study Consistency",
      type: "positive",
      icon: "✅",
      data: `Active on ${weekly.activeDaysThisWeek} of 7 days this week`,
      interpretation: "Your study pattern shows strong day-to-day regularity.",
      context: "Spaced study distribution significantly enhances memory retention and reduces exam anxiety.",
      action: "Keep up this spaced habit with consistent daily check-ins."
    });
  }

  // 5. Subject Neglect / Least Studied Subject
  if (weekly.leastStudiedSubject && weekly.leastStudiedSubject.studiedHours < 1.0) {
    interpretations.push({
      id: "interp_least_studied",
      category: "Neglected Subject",
      type: "info",
      icon: "🔍",
      data: `${weekly.leastStudiedSubject.name} study time: ${weekly.leastStudiedSubject.studiedHours} hours`,
      interpretation: `${weekly.leastStudiedSubject.name} received the least study time this week.`,
      context: `It represents only ${weekly.leastStudiedSubject.pctOfTotalStudyTime}% of your weekly study total.`,
      action: `Schedule a 45-minute revision block for ${weekly.leastStudiedSubject.name} to avoid falling behind.`
    });
  }

  return interpretations;
}
