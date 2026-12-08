// Learn Weave Rule-Based Recommendation Engine
// Generates transparent, explainable study-planning suggestions grounded in actual study data.
// Strict compliance: NO fake AI. Uses rule-based logic with full explainability (Recommendation, Reason, Evidence).

export function generateRecommendations(analytics) {
  if (!analytics) return [];

  const { weekly, subjects, attentionSubjects } = analytics;
  const recommendations = [];

  // RULE 1: Subject Target Shortfall (Highest Priority for Study Balance)
  attentionSubjects.forEach((sub) => {
    if (sub.targetCompletionPct < 70) {
      const suggestedMins = Math.min(90, Math.max(45, Math.round(sub.remainingHours * 30)));
      recommendations.push({
        id: `rec_deficit_${sub.id}`,
        ruleId: "RULE_SUBJECT_DEFICIT",
        ruleName: "Subject Target Shortfall",
        subjectId: sub.id,
        subjectName: sub.name,
        subjectColor: sub.color,
        priority: sub.targetCompletionPct < 40 ? "high" : "medium",
        recommendation: `Study ${sub.name} for ${suggestedMins >= 60 ? `${(suggestedMins / 60).toFixed(1)} hour` : `${suggestedMins} minutes`} tomorrow.`,
        reason: `${sub.name} is currently ${sub.remainingHours} hours below its weekly target.`,
        evidence: `Current: ${sub.studiedHours}h | Weekly Target: ${sub.targetHours}h | Remaining: ${sub.remainingHours}h (${sub.targetCompletionPct}% completed)`,
        recommendedDuration: suggestedMins,
        status: "pending",
        createdAt: new Date().toISOString()
      });
    }
  });

  // RULE 2: Weekly Goal Behind Schedule
  if (weekly.progressPct < 70 && weekly.remainingHours > 3) {
    const dailyAllocation = (Number(weekly.remainingHours) / 3).toFixed(1);
    recommendations.push({
      id: "rec_weekly_pace",
      ruleId: "RULE_WEEKLY_PACE",
      ruleName: "Overall Goal Pacing",
      subjectId: attentionSubjects[0]?.id || "sub_general",
      subjectName: attentionSubjects[0]?.name || "Overall Target",
      subjectColor: "#3b82f6",
      priority: "high",
      recommendation: `Increase daily study time by approximately ${dailyAllocation} hours over the next few days.`,
      reason: `You have completed ${weekly.progressPct}% of your weekly goal and need ${weekly.remainingHours} hours to finish.`,
      evidence: `Completed: ${weekly.totalHours}h | Weekly Goal: ${weekly.goalHours}h | Remaining: ${weekly.remainingHours}h`,
      recommendedDuration: Math.round(Number(dailyAllocation) * 60),
      status: "pending",
      createdAt: new Date().toISOString()
    });
  }

  // RULE 3: Cramming / Concentration Warning (Study Dispersion)
  if (weekly.activeDaysThisWeek <= 2 && Number(weekly.totalHours) >= 5) {
    recommendations.push({
      id: "rec_dispersion",
      ruleId: "RULE_SESSION_DISPERSION",
      ruleName: "Spaced Learning & Distribution",
      subjectId: "sub_general",
      subjectName: "Study Habit",
      subjectColor: "#f59e0b",
      priority: "medium",
      recommendation: "Distribute your study time across at least 4 to 5 days instead of large single-day sessions.",
      reason: "Your study hours are concentrated on only 2 days, which can lead to fatigue and lower retention.",
      evidence: `${weekly.totalHours} hours studied across only ${weekly.activeDaysThisWeek} active days this week`,
      recommendedDuration: 45,
      status: "pending",
      createdAt: new Date().toISOString()
    });
  }

  // RULE 4: Subject Dormancy / Neglect
  subjects.forEach((sub) => {
    if (sub.studiedHours === 0) {
      recommendations.push({
        id: `rec_dormant_${sub.id}`,
        ruleId: "RULE_DORMANT_SUBJECT",
        ruleName: "Subject Reactivation",
        subjectId: sub.id,
        subjectName: sub.name,
        subjectColor: sub.color,
        priority: "medium",
        recommendation: `Schedule a 45-minute introductory session for ${sub.name} this week.`,
        reason: `${sub.name} has not received any study time yet this week.`,
        evidence: `Completed: 0.0h | Target: ${sub.targetHours}h | Last studied: ${sub.lastStudiedDate || "No recent record"}`,
        recommendedDuration: 45,
        status: "pending",
        createdAt: new Date().toISOString()
      });
    }
  });

  // RULE 5: Near Goal Milestone (Encouragement)
  if (weekly.progressPct >= 80 && weekly.progressPct < 100) {
    recommendations.push({
      id: "rec_finish_line",
      ruleId: "RULE_GOAL_MILESTONE",
      ruleName: "Goal Milestone Completion",
      subjectId: "sub_general",
      subjectName: "Goal Milestone",
      subjectColor: "#10b981",
      priority: "low",
      recommendation: `Complete a ${weekly.remainingHours}h study session to reach 100% of your weekly goal.`,
      reason: "You are very close to reaching your weekly study target.",
      evidence: `Progress: ${weekly.progressPct}% | Remaining: ${weekly.remainingHours} hours to reach ${weekly.goalHours}h target`,
      recommendedDuration: Math.round(Number(weekly.remainingHours) * 60),
      status: "pending",
      createdAt: new Date().toISOString()
    });
  }

  // RULE 6: Weekly Target Exceeded (Maintenance)
  if (weekly.progressPct >= 100) {
    recommendations.push({
      id: "rec_exceeded_goal",
      ruleId: "RULE_GOAL_MASTERY",
      ruleName: "Goal Mastery Maintenance",
      subjectId: "sub_general",
      subjectName: "Target Achieved",
      subjectColor: "#10b981",
      priority: "low",
      recommendation: "Review tricky summary notes or do active recall quizzes without adding excessive study hours.",
      reason: "You have achieved your weekly goal ahead of schedule.",
      evidence: `Studied: ${weekly.totalHours}h vs Goal: ${weekly.goalHours}h (${weekly.progressPct}% achieved)`,
      recommendedDuration: 30,
      status: "pending",
      createdAt: new Date().toISOString()
    });
  }

  // RULE 7: Declining Study Output Warning
  if (Number(weekly.prevWeekTotalHours) > 0 && Number(weekly.weekDiffHours) < -2.0) {
    recommendations.push({
      id: "rec_declining_output",
      ruleId: "RULE_DECLINING_OUTPUT",
      ruleName: "Momentum Recovery",
      subjectId: "sub_general",
      subjectName: "Study Habit",
      subjectColor: "#ef4444",
      priority: "high",
      recommendation: "Plan two 45-minute focus blocks over the weekend to stabilize your weekly pace.",
      reason: `Your study time decreased by ${Math.abs(Number(weekly.weekDiffHours))} hours compared with last week.`,
      evidence: `Current week: ${weekly.totalHours}h | Previous week: ${weekly.prevWeekTotalHours}h (Change: ${weekly.weekDiffHours}h)`,
      recommendedDuration: 45,
      status: "pending",
      createdAt: new Date().toISOString()
    });
  }

  return recommendations;
}

// Selects the single most actionable study decision for "My Next Study Action"
export function getNextStudyAction(recommendations = [], analytics = {}) {
  if (!recommendations || recommendations.length === 0) {
    return {
      subjectName: "General Study",
      subjectId: "sub_general",
      recommendedTimeMinutes: 45,
      recommendation: "Start a 45-minute focused study session on your primary academic subject.",
      reason: "Consistent daily study maintains your study streak and cognitive momentum.",
      evidence: "Current Streak: " + (analytics.today?.currentStreak || 0) + " Days"
    };
  }

  // Prioritize high priority recommendations first
  const highPriority = recommendations.filter((r) => r.priority === "high");
  const candidate = highPriority.length > 0 ? highPriority[0] : recommendations[0];

  return {
    id: candidate.id,
    subjectId: candidate.subjectId,
    subjectName: candidate.subjectName,
    subjectColor: candidate.subjectColor || "#3b82f6",
    recommendedTimeMinutes: candidate.recommendedDuration || 60,
    recommendation: candidate.recommendation,
    reason: candidate.reason,
    evidence: candidate.evidence,
    ruleName: candidate.ruleName
  };
}

