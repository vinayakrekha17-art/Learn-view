// Learn Weave Research Data Store & LocalStorage Persistence Layer
// Adheres to the 7 core data models specified for the Learn Weave Research Project:
// Student, Subject, StudySession, StudyGoal, Recommendation, Evaluation, Feedback

const STORAGE_KEYS = {
  STUDENT: "learnweave_student",
  SUBJECTS: "learnweave_subjects",
  SESSIONS: "learnweave_sessions",
  GOALS: "learnweave_goals",
  RECOMMENDATIONS: "learnweave_recommendations",
  PLANNED_ACTIONS: "learnweave_planned_actions",
  EVALUATIONS: "learnweave_evaluations",
  FEEDBACK: "learnweave_feedback",
  SETTINGS: "learnweave_settings",
  VIDEO_NOTES: "learnweave_video_notes"
};

function getStored(key) {
  if (typeof window === "undefined") return null;
  const current = localStorage.getItem(key);
  if (current !== null) return current;
  const legacyKey = key.replace("learnweave_", "studysense_");
  return localStorage.getItem(legacyKey);
}

// Realistic baseline academic seed data
const SEED_STUDENT = {
  id: "std_vinayak_1",
  name: "Vinayak Sharma",
  email: "vinayak.sharma@university.edu",
  studyGoal: "Master Core Computer Science & Crack Technical Interviews with 9+ CGPA",
  semester: "6th Semester B.Tech CSE",
  institution: "National Institute of Technology"
};

const SEED_SUBJECTS = [
  { id: "sub_math", name: "Mathematics", weeklyTarget: 5, color: "#3b82f6", code: "CS301", description: "Discrete Mathematics & Linear Algebra" },
  { id: "sub_dbms", name: "DBMS", weeklyTarget: 6, color: "#10b981", code: "CS302", description: "Database Management Systems & SQL Optimization" },
  { id: "sub_os", name: "Operating Systems", weeklyTarget: 5, color: "#8b5cf6", code: "CS303", description: "Processes, Memory Management & Synchronization" },
  { id: "sub_cn", name: "Computer Networks", weeklyTarget: 4, color: "#f59e0b", code: "CS304", description: "TCP/IP Stack, Routing Protocols & Socket Programming" },
  { id: "sub_aiml", name: "AI & Machine Learning", weeklyTarget: 5, color: "#ec4899", code: "CS305", description: "Supervised Learning, Neural Networks & Learning Analytics" }
];

function getFormattedDate(daysAgo = 0) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().split("T")[0];
}

function generateSeedSessions() {
  const today = getFormattedDate(0);
  const yesterday = getFormattedDate(1);
  const day2 = getFormattedDate(2);
  const day3 = getFormattedDate(3);
  const day4 = getFormattedDate(4);
  const day5 = getFormattedDate(5);
  const day6 = getFormattedDate(6);

  // Previous week dates
  const prev1 = getFormattedDate(7);
  const prev2 = getFormattedDate(8);
  const prev3 = getFormattedDate(9);
  const prev4 = getFormattedDate(10);
  const prev5 = getFormattedDate(11);

  return [
    // Today's sessions (3h 20m = 12000s)
    {
      id: "sess_today_1",
      subjectId: "sub_dbms",
      subjectName: "DBMS",
      startTime: `${today}T09:30:00Z`,
      endTime: `${today}T11:00:00Z`,
      duration: 5400, // 1h 30m (90m)
      date: today,
      notes: "Transactions and ACID properties, concurrency control"
    },
    {
      id: "sess_today_2",
      subjectId: "sub_math",
      subjectName: "Mathematics",
      startTime: `${today}T14:00:00Z`,
      endTime: `${today}T15:00:00Z`,
      duration: 3600, // 1h (60m)
      date: today,
      notes: "Eigenvalues, Eigenvectors and Diagonalization"
    },
    {
      id: "sess_today_3",
      subjectId: "sub_aiml",
      subjectName: "AI & Machine Learning",
      startTime: `${today}T16:30:00Z`,
      endTime: `${today}T17:20:00Z`,
      duration: 3000, // 50m
      date: today,
      notes: "Decision Trees & Random Forests implementation"
    },

    // Current Week earlier days
    // Yesterday
    {
      id: "sess_cw_1",
      subjectId: "sub_dbms",
      subjectName: "DBMS",
      startTime: `${yesterday}T10:00:00Z`,
      endTime: `${yesterday}T12:00:00Z`,
      duration: 7200, // 2h
      date: yesterday,
      notes: "B+ Tree Indexing and query execution plans"
    },
    {
      id: "sess_cw_2",
      subjectId: "sub_os",
      subjectName: "Operating Systems",
      startTime: `${yesterday}T15:00:00Z`,
      endTime: `${yesterday}T16:30:00Z`,
      duration: 5400, // 1.5h
      date: yesterday,
      notes: "Virtual memory paging algorithms"
    },

    // 2 days ago
    {
      id: "sess_cw_3",
      subjectId: "sub_dbms",
      subjectName: "DBMS",
      startTime: `${day2}T09:00:00Z`,
      endTime: `${day2}T11:30:00Z`,
      duration: 9000, // 2.5h
      date: day2,
      notes: "Normalization 3NF, BCNF proofs and exercises"
    },
    {
      id: "sess_cw_4",
      subjectId: "sub_aiml",
      subjectName: "AI & Machine Learning",
      startTime: `${day2}T14:00:00Z`,
      endTime: `${day2}T15:30:00Z`,
      duration: 5400, // 1.5h
      date: day2,
      notes: "Gradient Descent optimization and cost curves"
    },

    // 3 days ago
    {
      id: "sess_cw_5",
      subjectId: "sub_dbms",
      subjectName: "DBMS",
      startTime: `${day3}T11:00:00Z`,
      endTime: `${day3}T13:00:00Z`,
      duration: 7200, // 2h
      date: day3,
      notes: "SQL window functions and complex queries"
    },
    {
      id: "sess_cw_6",
      subjectId: "sub_math",
      subjectName: "Mathematics",
      startTime: `${day3}T16:00:00Z`,
      endTime: `${day3}T17:00:00Z`,
      duration: 3600, // 1h
      date: day3,
      notes: "Graph theory: Eulerian circuits and vertex coloring"
    },

    // 4 days ago
    {
      id: "sess_cw_7",
      subjectId: "sub_os",
      subjectName: "Operating Systems",
      startTime: `${day4}T10:00:00Z`,
      endTime: `${day4}T11:45:00Z`,
      duration: 6300, // 1h 45m
      date: day4,
      notes: "Process synchronization semaphores and mutex"
    },

    // 5 days ago
    {
      id: "sess_cw_8",
      subjectId: "sub_aiml",
      subjectName: "AI & Machine Learning",
      startTime: `${day5}T14:00:00Z`,
      endTime: `${day5}T16:00:00Z`,
      duration: 7200, // 2h
      date: day5,
      notes: "Linear & Logistic Regression derivations"
    },

    // 6 days ago
    {
      id: "sess_cw_9",
      subjectId: "sub_cn",
      subjectName: "Computer Networks",
      startTime: `${day6}T16:00:00Z`,
      endTime: `${day6}T16:45:00Z`,
      duration: 2700, // 45m (Only 45m this week - lowest!)
      date: day6,
      notes: "OSI vs TCP/IP layer protocols"
    },

    // Previous Week (for realistic week-over-week analytical comparison)
    {
      id: "sess_pw_1",
      subjectId: "sub_math",
      subjectName: "Mathematics",
      startTime: `${prev1}T10:00:00Z`,
      endTime: `${prev1}T13:00:00Z`,
      duration: 10800, // 3h
      date: prev1,
      notes: "Multivariable calculus"
    },
    {
      id: "sess_pw_2",
      subjectId: "sub_os",
      subjectName: "Operating Systems",
      startTime: `${prev2}T09:00:00Z`,
      endTime: `${prev2}T12:00:00Z`,
      duration: 10800, // 3h
      date: prev2,
      notes: "Deadlocks and Bankers algorithm"
    },
    {
      id: "sess_pw_3",
      subjectId: "sub_cn",
      subjectName: "Computer Networks",
      startTime: `${prev3}T14:00:00Z`,
      endTime: `${prev3}T17:00:00Z`,
      duration: 10800, // 3h
      date: prev3,
      notes: "Subnetting and CIDR addressing"
    },
    {
      id: "sess_pw_4",
      subjectId: "sub_dbms",
      subjectName: "DBMS",
      startTime: `${prev4}T10:00:00Z`,
      endTime: `${prev4}T13:30:00Z`,
      duration: 12600, // 3.5h
      date: prev4,
      notes: "Relational algebra and calculus"
    },
    {
      id: "sess_pw_5",
      subjectId: "sub_aiml",
      subjectName: "AI & Machine Learning",
      startTime: `${prev5}T11:00:00Z`,
      endTime: `${prev5}T14:00:00Z`,
      duration: 10800, // 3h
      date: prev5,
      notes: "Probability and Bayes Theorem in ML"
    }
  ];
}

const SEED_SETTINGS = {
  dashboardMode: "actionable", // "actionable" (Mode B) vs "standard" (Mode A)
  dailyGoalHours: 5,
  weeklyGoalHours: 25,
  currentStreak: 0,
  bestStreak: 0,
  theme: "dark",
  enableSound: false,
  showContextFrames: true
};

const SEED_GOALS = [
  { id: "goal_daily", period: "daily", targetHours: 5, completedHours: 3.33 },
  { id: "goal_weekly", period: "weekly", targetHours: 25, completedHours: 19.0 }
];

class StudySenseStore {
  constructor() {
    this.listeners = new Set();
    this.init();
  }

  init() {
    if (typeof window === "undefined") return;

    if (!getStored(STORAGE_KEYS.STUDENT)) {
      localStorage.setItem(STORAGE_KEYS.STUDENT, JSON.stringify(SEED_STUDENT));
    }
    if (!getStored(STORAGE_KEYS.SUBJECTS)) {
      localStorage.setItem(STORAGE_KEYS.SUBJECTS, JSON.stringify(SEED_SUBJECTS));
    }
    if (!getStored(STORAGE_KEYS.SESSIONS)) {
      localStorage.setItem(STORAGE_KEYS.SESSIONS, JSON.stringify([]));
    }
    if (!getStored(STORAGE_KEYS.GOALS)) {
      localStorage.setItem(STORAGE_KEYS.GOALS, JSON.stringify(SEED_GOALS));
    }
    if (!getStored(STORAGE_KEYS.SETTINGS)) {
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(SEED_SETTINGS));
    }
    if (!getStored(STORAGE_KEYS.RECOMMENDATIONS)) {
      localStorage.setItem(STORAGE_KEYS.RECOMMENDATIONS, JSON.stringify([]));
    }
    if (!getStored(STORAGE_KEYS.PLANNED_ACTIONS)) {
      localStorage.setItem(STORAGE_KEYS.PLANNED_ACTIONS, JSON.stringify([]));
    }
    if (!getStored(STORAGE_KEYS.EVALUATIONS)) {
      localStorage.setItem(STORAGE_KEYS.EVALUATIONS, JSON.stringify([]));
    }
    if (!getStored(STORAGE_KEYS.FEEDBACK)) {
      localStorage.setItem(STORAGE_KEYS.FEEDBACK, JSON.stringify([]));
    }
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  notify() {
    this.listeners.forEach((fn) => {
      try {
        fn();
      } catch (err) {
        console.error("Store listener error:", err);
      }
    });
  }

  // --- Student Profile ---
  getStudent() {
    try {
      if (typeof window !== "undefined") {
        const saUser = localStorage.getItem("sa_user");
        if (saUser) {
          const u = JSON.parse(saUser);
          return {
            id: u.id || u._id,
            name: u.name || "",
            email: u.email || "",
            semester: u.semester || "",
            institution: u.institution || "",
          };
        }
      }
      const data = getStored(STORAGE_KEYS.STUDENT);
      return data ? JSON.parse(data) : { name: "", email: "", semester: "", institution: "" };
    } catch {
      return { name: "", email: "", semester: "", institution: "" };
    }
  }

  updateStudent(updated) {
    const current = this.getStudent();
    const next = { ...current, ...updated };
    localStorage.setItem(STORAGE_KEYS.STUDENT, JSON.stringify(next));
    this.notify();
    return next;
  }

  // --- Subjects ---
  getSubjects() {
    try {
      const data = getStored(STORAGE_KEYS.SUBJECTS);
      return data ? JSON.parse(data) : SEED_SUBJECTS;
    } catch {
      return SEED_SUBJECTS;
    }
  }

  addSubject(subject) {
    const list = this.getSubjects();
    const newSubject = {
      id: subject.id || `sub_${Date.now()}`,
      name: subject.name.trim(),
      weeklyTarget: Number(subject.weeklyTarget) || 5,
      color: subject.color || "#6366f1",
      code: subject.code || "",
      description: subject.description || ""
    };
    list.push(newSubject);
    localStorage.setItem(STORAGE_KEYS.SUBJECTS, JSON.stringify(list));
    this.notify();
    return newSubject;
  }

  updateSubject(id, updates) {
    const list = this.getSubjects().map((sub) => {
      if (sub.id === id) {
        return {
          ...sub,
          ...updates,
          weeklyTarget: Number(updates.weeklyTarget ?? sub.weeklyTarget)
        };
      }
      return sub;
    });
    localStorage.setItem(STORAGE_KEYS.SUBJECTS, JSON.stringify(list));
    this.notify();
  }

  deleteSubject(id) {
    const list = this.getSubjects().filter((sub) => sub.id !== id);
    localStorage.setItem(STORAGE_KEYS.SUBJECTS, JSON.stringify(list));
    this.notify();
  }

  // --- Study Sessions ---
  getSessions() {
    try {
      const data = getStored(STORAGE_KEYS.SESSIONS);
      if (!data) return [];
      const parsed = JSON.parse(data);
      if (!Array.isArray(parsed)) return [];
      // Exclude hardcoded demo seed sessions to keep calculations 100% genuine
      return parsed.filter(
        (s) =>
          !String(s.id).startsWith("sess_today_") &&
          !String(s.id).startsWith("sess_cw_") &&
          !String(s.id).startsWith("sess_pw_")
      );
    } catch {
      return [];
    }
  }

  addSession(session) {
    const list = this.getSessions();
    const subjects = this.getSubjects();
    const matchedSubject = subjects.find((s) => s.id === session.subjectId || s.name === session.subjectName);

    const now = new Date();
    const duration = Number(session.duration) || 0;
    const startTime = session.startTime || new Date(now.getTime() - duration * 1000).toISOString();
    const endTime = session.endTime || now.toISOString();
    const date = session.date || now.toISOString().split("T")[0];

    const newSession = {
      id: session.id || `sess_${Date.now()}`,
      subjectId: matchedSubject ? matchedSubject.id : (session.subjectId || "sub_other"),
      subjectName: matchedSubject ? matchedSubject.name : (session.subjectName || "General Study"),
      startTime,
      endTime,
      duration,
      date,
      notes: session.notes || ""
    };

    list.unshift(newSession);
    localStorage.setItem(STORAGE_KEYS.SESSIONS, JSON.stringify(list));
    this.notify();
    return newSession;
  }

  deleteSession(id) {
    const list = this.getSessions().filter((s) => s.id !== id);
    localStorage.setItem(STORAGE_KEYS.SESSIONS, JSON.stringify(list));
    this.notify();
  }

  // --- Settings & Modes ---
  getSettings() {
    try {
      const data = getStored(STORAGE_KEYS.SETTINGS);
      return data ? JSON.parse(data) : SEED_SETTINGS;
    } catch {
      return SEED_SETTINGS;
    }
  }

  updateSettings(updates) {
    const current = this.getSettings();
    const next = { ...current, ...updates };
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(next));
    this.notify();
    return next;
  }

  setDashboardMode(mode) {
    return this.updateSettings({ dashboardMode: mode });
  }

  // --- Goals ---
  getGoals() {
    try {
      const data = getStored(STORAGE_KEYS.GOALS);
      return data ? JSON.parse(data) : SEED_GOALS;
    } catch {
      return SEED_GOALS;
    }
  }

  updateGoals({ dailyHours, weeklyHours }) {
    const current = this.getGoals();
    const next = current.map((g) => {
      if (g.period === "daily" && dailyHours !== undefined) {
        return { ...g, targetHours: Number(dailyHours) };
      }
      if (g.period === "weekly" && weeklyHours !== undefined) {
        return { ...g, targetHours: Number(weeklyHours) };
      }
      return g;
    });
    localStorage.setItem(STORAGE_KEYS.GOALS, JSON.stringify(next));
    this.updateSettings({
      dailyGoalHours: dailyHours !== undefined ? Number(dailyHours) : undefined,
      weeklyGoalHours: weeklyHours !== undefined ? Number(weeklyHours) : undefined
    });
    this.notify();
  }

  // --- Recommendations ---
  getRecommendations() {
    try {
      const data = getStored(STORAGE_KEYS.RECOMMENDATIONS);
      return data ? JSON.parse(data) : [];
    } catch {
      return [];
    }
  }

  saveRecommendations(recs, silent = false) {
    localStorage.setItem(STORAGE_KEYS.RECOMMENDATIONS, JSON.stringify(recs));
    if (!silent) this.notify();
  }

  updateRecommendationStatus(id, status, extra = {}) {
    const recs = this.getRecommendations().map((r) => {
      if (r.id === id) {
        return {
          ...r,
          status,
          ...extra,
          updatedAt: new Date().toISOString(),
          completedAt: status === "completed" ? new Date().toISOString() : r.completedAt
        };
      }
      return r;
    });
    this.saveRecommendations(recs);
  }

  // --- Planned Study Actions ("My Next Study Action") ---
  getPlannedActions() {
    try {
      const data = getStored(STORAGE_KEYS.PLANNED_ACTIONS);
      return data ? JSON.parse(data) : [];
    } catch {
      return [];
    }
  }

  addPlannedAction(action) {
    const list = this.getPlannedActions();
    const item = {
      id: action.id || `plan_${Date.now()}`,
      recommendationId: action.recommendationId || null,
      subjectId: action.subjectId,
      subjectName: action.subjectName,
      durationMinutes: action.durationMinutes || 60,
      reason: action.reason || "",
      evidence: action.evidence || "",
      status: "planned", // planned | in_progress | completed
      scheduledDate: action.scheduledDate || new Date().toISOString().split("T")[0],
      createdAt: new Date().toISOString()
    };
    list.unshift(item);
    localStorage.setItem(STORAGE_KEYS.PLANNED_ACTIONS, JSON.stringify(list));

    // If linked to a recommendation, mark recommendation as accepted
    if (action.recommendationId) {
      this.updateRecommendationStatus(action.recommendationId, "accepted");
    }

    this.notify();
    return item;
  }

  updatePlannedActionStatus(id, status) {
    const list = this.getPlannedActions().map((a) => {
      if (a.id === id) {
        return { ...a, status, completedAt: status === "completed" ? new Date().toISOString() : a.completedAt };
      }
      return a;
    });
    localStorage.setItem(STORAGE_KEYS.PLANNED_ACTIONS, JSON.stringify(list));
    this.notify();
  }

  // --- Feedback ---
  getFeedback() {
    try {
      const data = getStored(STORAGE_KEYS.FEEDBACK);
      return data ? JSON.parse(data) : [];
    } catch {
      return [];
    }
  }

  addFeedback(feedback) {
    const list = this.getFeedback();
    const item = {
      id: feedback.id || `fb_${Date.now()}`,
      recommendationId: feedback.recommendationId,
      subjectName: feedback.subjectName || "",
      usefulnessRating: feedback.usefulnessRating, // "Very useful" | "Useful" | "Neutral" | "Not useful" | "Not useful at all"
      clarityRating: feedback.clarityRating, // "Very easy" | "Easy" | "Neutral" | "Difficult" | "Very difficult"
      comment: feedback.comment || "",
      timestamp: new Date().toISOString()
    };
    list.unshift(item);
    localStorage.setItem(STORAGE_KEYS.FEEDBACK, JSON.stringify(list));
    this.notify();
    return item;
  }

  // --- Research Evaluation Tasks & Empirical Results ---
  getEvaluations() {
    try {
      const data = getStored(STORAGE_KEYS.EVALUATIONS);
      return data ? JSON.parse(data) : [];
    } catch {
      return [];
    }
  }

  recordEvaluation(evalItem) {
    const list = this.getEvaluations();
    const item = {
      id: evalItem.id || `eval_${Date.now()}`,
      taskId: evalItem.taskId,
      taskQuestion: evalItem.taskQuestion,
      selectedAnswer: evalItem.selectedAnswer,
      correctAnswer: evalItem.correctAnswer,
      isCorrect: Boolean(evalItem.isCorrect),
      responseTimeMs: Number(evalItem.responseTimeMs) || 0,
      mode: evalItem.mode || "actionable", // "standard" or "actionable"
      timestamp: new Date().toISOString()
    };
    list.push(item);
    localStorage.setItem(STORAGE_KEYS.EVALUATIONS, JSON.stringify(list));
    this.notify();
    return item;
  }

  clearEvaluations() {
    localStorage.setItem(STORAGE_KEYS.EVALUATIONS, JSON.stringify([]));
    this.notify();
  }

  // --- Video Lecture Active Recall & Key Notes ---
  getAllVideoNotes() {
    try {
      const data = getStored(STORAGE_KEYS.VIDEO_NOTES);
      return data ? JSON.parse(data) : [];
    } catch {
      return [];
    }
  }

  getVideoNotes(videoId = null) {
    const list = this.getAllVideoNotes();
    if (!videoId) return list;
    return list.filter((n) => n.videoId === videoId);
  }

  addVideoNote({ videoId, videoTitle, text, timestamp, videoUrl = "" }) {
    const list = this.getAllVideoNotes();
    const item = {
      id: `vnote_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      videoId,
      videoTitle: videoTitle || "Lecture Class",
      text: String(text).trim(),
      timestamp: timestamp || new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      date: new Date().toISOString(),
      videoUrl: videoUrl || (videoId ? `https://www.youtube.com/watch?v=${videoId}` : ""),
    };
    list.unshift(item);
    localStorage.setItem(STORAGE_KEYS.VIDEO_NOTES, JSON.stringify(list));
    this.notify();
    return item;
  }

  deleteVideoNote(id) {
    const list = this.getAllVideoNotes().filter((n) => n.id !== id);
    localStorage.setItem(STORAGE_KEYS.VIDEO_NOTES, JSON.stringify(list));
    this.notify();
    return true;
  }

  resetToDefault() {
    localStorage.setItem(STORAGE_KEYS.STUDENT, JSON.stringify(SEED_STUDENT));
    localStorage.setItem(STORAGE_KEYS.SUBJECTS, JSON.stringify(SEED_SUBJECTS));
    localStorage.setItem(STORAGE_KEYS.SESSIONS, JSON.stringify(generateSeedSessions()));
    localStorage.setItem(STORAGE_KEYS.GOALS, JSON.stringify(SEED_GOALS));
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(SEED_SETTINGS));
    localStorage.setItem(STORAGE_KEYS.RECOMMENDATIONS, JSON.stringify([]));
    localStorage.setItem(STORAGE_KEYS.PLANNED_ACTIONS, JSON.stringify([]));
    localStorage.setItem(STORAGE_KEYS.EVALUATIONS, JSON.stringify([]));
    localStorage.setItem(STORAGE_KEYS.FEEDBACK, JSON.stringify([]));
    this.notify();
  }
}

export const studySenseStore = new StudySenseStore();
export default studySenseStore;
