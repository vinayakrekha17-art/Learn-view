// Learn Weave Research Evaluation Engine
// Powers the empirical evaluation protocol for measuring:
// 1. Interpretation Accuracy
// 2. Decision Accuracy
// 3. Decision Time (Latency)
// 4. Recommendation Acceptance & Completion
// 5. System Usability (SUS) & User Satisfaction

export function generateEvaluationTasks(analytics, recommendations) {
  if (!analytics) return [];

  const { weekly, attentionSubjects, subjects } = analytics;

  // Derive dynamic ground truth from current analytics
  const lowestSub = attentionSubjects[0] || (subjects.length > 0 ? subjects[0] : { name: "Mathematics" });
  const hoursRemaining = weekly.remainingHours;
  const isImproving = weekly.isIncreasing;
  const topRec = recommendations.length > 0 ? recommendations[0] : null;

  return [
    {
      id: "eval_task_1",
      number: 1,
      title: "Task 1: Subject Attention Identification",
      question: "Based on your study data this week, which subject needs the most attention?",
      category: "Interpretation Accuracy",
      options: subjects.slice(0, 4).map((s) => s.name),
      correctAnswer: lowestSub.name,
      explanation: `${lowestSub.name} has completed only ${lowestSub.targetCompletionPct}% of its target (${lowestSub.studiedHours}h of ${lowestSub.targetHours}h), with ${lowestSub.remainingHours} hours remaining.`
    },
    {
      id: "eval_task_2",
      number: 2,
      title: "Task 2: Weekly Goal Gap Calculation",
      question: "How many study hours remain to reach your weekly study goal?",
      category: "Interpretation Accuracy",
      options: [
        `${hoursRemaining} hours`,
        `${(Number(hoursRemaining) + 3).toFixed(1)} hours`,
        `${Math.max(0, Number(hoursRemaining) - 2).toFixed(1)} hours`,
        "0 hours (Goal achieved)"
      ],
      correctAnswer: `${hoursRemaining} hours`,
      explanation: `Your weekly goal is ${weekly.goalHours}h and you have completed ${weekly.totalHours}h, leaving ${hoursRemaining} hours remaining.`
    },
    {
      id: "eval_task_3",
      number: 3,
      title: "Task 3: Study-Planning Priority Decision",
      question: "Which subject should you prioritize studying tomorrow to maintain balanced progress?",
      category: "Decision Accuracy",
      options: subjects.slice(0, 4).map((s) => s.name),
      correctAnswer: lowestSub.name,
      explanation: `Allocating time to ${lowestSub.name} addresses the biggest study deficit and prevents cramming before deadlines.`
    },
    {
      id: "eval_task_4",
      number: 4,
      title: "Task 4: Temporal Trend Comprehension",
      question: "Is your total study time improving or declining compared with the previous week?",
      category: "Interpretation Accuracy",
      options: [
        isImproving ? "Improving (Higher study hours)" : "Declining (Lower study hours)",
        isImproving ? "Declining (Lower study hours)" : "Improving (Higher study hours)",
        "Exactly identical",
        "Cannot be determined from the dashboard"
      ],
      correctAnswer: isImproving ? "Improving (Higher study hours)" : "Declining (Lower study hours)",
      explanation: `Current week total is ${weekly.totalHours}h vs previous week ${weekly.prevWeekTotalHours}h (Difference: ${weekly.weekDiffHours}h).`
    },
    {
      id: "eval_task_5",
      number: 5,
      title: "Task 5: Recommendation Rationale",
      question: topRec
        ? `What is the primary reason the system generated the recommendation for ${topRec.subjectName}?`
        : "What is the primary objective of actionable study recommendations?",
      category: "Decision Accuracy",
      options: topRec
        ? [
            topRec.reason,
            `Because ${topRec.subjectName} has already exceeded its target`,
            "Due to random rotation among all subjects",
            "Because no other subjects are enrolled"
          ]
        : [
            "To help students convert raw numbers into appropriate study decisions",
            "To force students to study 10 hours every day",
            "To replace human teachers with automated graders",
            "To rank students publicly against classmates"
          ],
      correctAnswer: topRec ? topRec.reason : "To help students convert raw numbers into appropriate study decisions",
      explanation: topRec
        ? `The recommendation engine bases its suggestion on: "${topRec.reason}" with evidence: "${topRec.evidence}".`
        : "Learn Weave investigates whether actionable feedback bridges the gap from study data to study action."
    }
  ];
}

// Compute research metrics from recorded evaluations, recommendations, and feedback
export function computeResearchMetrics(evaluations = [], recommendations = [], feedback = []) {
  const hasEvals = evaluations && evaluations.length > 0;
  const hasRecs = recommendations && recommendations.length > 0;
  const hasFeedback = feedback && feedback.length > 0;

  // 1. Interpretation & Decision Accuracy
  let interpCorrect = 0;
  let interpTotal = 0;
  let decisionCorrect = 0;
  let decisionTotal = 0;
  let totalTimeMs = 0;

  evaluations.forEach((ev) => {
    totalTimeMs += ev.responseTimeMs || 0;
    if (ev.taskId === "eval_task_1" || ev.taskId === "eval_task_2" || ev.taskId === "eval_task_4") {
      interpTotal++;
      if (ev.isCorrect) interpCorrect++;
    } else {
      decisionTotal++;
      if (ev.isCorrect) decisionCorrect++;
    }
  });

  const interpretationAccuracy = interpTotal > 0 ? Math.round((interpCorrect / interpTotal) * 100) : null;
  const decisionAccuracy = decisionTotal > 0 ? Math.round((decisionCorrect / decisionTotal) * 100) : null;
  const avgDecisionTimeSec = evaluations.length > 0 ? (totalTimeMs / evaluations.length / 1000).toFixed(1) : null;

  // 2. Recommendation Acceptance & Completion
  let acceptedCount = 0;
  let completedCount = 0;

  recommendations.forEach((r) => {
    if (r.status === "accepted" || r.status === "completed") acceptedCount++;
    if (r.status === "completed") completedCount++;
  });

  const recommendationAcceptanceRate = hasRecs ? Math.round((acceptedCount / recommendations.length) * 100) : null;
  const recommendationCompletionRate = acceptedCount > 0 ? Math.round((completedCount / acceptedCount) * 100) : null;

  // 3. User Satisfaction (1-5 Likert scale)
  const usefulnessMap = {
    "Very useful": 5,
    "Useful": 4,
    "Neutral": 3,
    "Not useful": 2,
    "Not useful at all": 1
  };

  const clarityMap = {
    "Very easy": 5,
    "Easy": 4,
    "Neutral": 3,
    "Difficult": 2,
    "Very difficult": 1
  };

  let totalSat = 0;
  let totalClarity = 0;
  feedback.forEach((f) => {
    totalSat += usefulnessMap[f.usefulnessRating] || 4;
    totalClarity += clarityMap[f.clarityRating] || 4;
  });

  const avgSatisfaction = hasFeedback ? (totalSat / feedback.length).toFixed(1) : null;
  const avgClarity = hasFeedback ? (totalClarity / feedback.length).toFixed(1) : null;

  // 4. Mode Comparison (Mode A vs Mode B)
  const modeAEvals = evaluations.filter((e) => e.mode === "standard");
  const modeBEvals = evaluations.filter((e) => e.mode === "actionable");

  const modeAAccuracy = modeAEvals.length > 0
    ? Math.round((modeAEvals.filter((e) => e.isCorrect).length / modeAEvals.length) * 100)
    : null;
  const modeBAccuracy = modeBEvals.length > 0
    ? Math.round((modeBEvals.filter((e) => e.isCorrect).length / modeBEvals.length) * 100)
    : null;

  const modeATimeSec = modeAEvals.length > 0
    ? (modeAEvals.reduce((acc, e) => acc + (e.responseTimeMs || 0), 0) / modeAEvals.length / 1000).toFixed(1)
    : null;
  const modeBTimeSec = modeBEvals.length > 0
    ? (modeBEvals.reduce((acc, e) => acc + (e.responseTimeMs || 0), 0) / modeBEvals.length / 1000).toFixed(1)
    : null;

  return {
    hasData: hasEvals || hasRecs || hasFeedback,
    totalEvaluationsCompleted: evaluations.length,
    interpretationAccuracy,
    decisionAccuracy,
    avgDecisionTimeSec,
    recommendationAcceptanceRate,
    recommendationCompletionRate,
    acceptedCount,
    completedCount,
    totalRecommendations: recommendations.length,
    avgSatisfaction,
    avgClarity,
    feedbackCount: feedback.length,
    modeComparison: {
      modeA: {
        total: modeAEvals.length,
        accuracy: modeAAccuracy,
        avgTimeSec: modeATimeSec
      },
      modeB: {
        total: modeBEvals.length,
        accuracy: modeBAccuracy,
        avgTimeSec: modeBTimeSec
      }
    }
  };
}
