import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import bcrypt from "bcryptjs";
import { calculateStreaks } from "../utils/streak.js";
import {
  startOfDay,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  DAY_NAMES,
} from "../utils/dateHelpers.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, "..", "..", "data");
const STORE_PATH = path.join(DATA_DIR, "store.json");

const DEFAULT_SUBJECTS = [
  { id: "sub_1", name: "Mathematics", color: "#3b82f6", targetDailyMinutes: 60 },
  { id: "sub_2", name: "Computer Science", color: "#6366f1", targetDailyMinutes: 90 },
  { id: "sub_3", name: "Physics", color: "#8b5cf6", targetDailyMinutes: 45 },
  { id: "sub_4", name: "Chemistry", color: "#06b6d4", targetDailyMinutes: 45 },
  { id: "sub_5", name: "General Study", color: "#22c55e", targetDailyMinutes: 60 },
];

function getInitialData() {
  const salt = bcrypt.genSaltSync(10);
  const demoHash = bcrypt.hashSync("password123", salt);

  return {
    users: [
      {
        id: "demo_user_1",
        email: "demo@student.ai",
        passwordHash: demoHash,
        name: "Demo Student",
        createdAt: new Date().toISOString(),
      },
    ],
    passwordResets: [],
    subjects: DEFAULT_SUBJECTS.map((s) => ({ ...s, userId: null })),
    sessions: [
      {
        id: "sess_1",
        userId: "demo_user_1",
        subject: "Mathematics",
        duration: 1800, // 30 min
        date: new Date().toISOString(),
      },
      {
        id: "sess_2",
        userId: "demo_user_1",
        subject: "Computer Science",
        duration: 2700, // 45 min
        date: new Date(Date.now() - 86400000).toISOString(),
      },
    ],
    notes: [
      {
        id: "note_1",
        userId: "demo_user_1",
        topic: "Calculus Fundamentals",
        content: "Key derivatives:\n- d/dx(x^n) = n*x^(n-1)\n- d/dx(sin x) = cos x\n- d/dx(e^x) = e^x",
        bookmarked: true,
        createdAt: new Date().toISOString(),
      },
    ],
    quizAttempts: [
      {
        id: "quiz_1",
        userId: "demo_user_1",
        topic: "Computer Science Basics",
        total: 5,
        correct: 4,
        durationSec: 120,
        createdAt: new Date().toISOString(),
      },
    ],
    savedVideos: [
      {
        id: "vid_1",
        userId: "demo_user_1",
        videoId: "WUvTyaaNkzM",
        title: "Calculus & Algebra — CrashCourse",
        channelTitle: "CrashCourse",
        thumbnail: "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=480&auto=format&fit=crop&q=60",
        subject: "Mathematics",
        language: "en",
        createdAt: new Date().toISOString(),
      },
    ],
    chatSessions: [],
    flashcards: [
      {
        id: "fc_1",
        userId: "demo_user_1",
        topic: "Machine Learning",
        front: "What is the primary difference between L1 (Lasso) and L2 (Ridge) Regularization?",
        back: "L1 adds the absolute value of coefficients (|w|) promoting feature sparsity/selection. L2 adds squared magnitude (w^2) shrinking weights smoothly without driving them strictly to zero.",
        hint: "Think about sparsity vs shrinkage.",
        difficulty: "Medium",
        reviews: 3,
        lastReviewed: new Date().toISOString(),
      },
      {
        id: "fc_2",
        userId: "demo_user_1",
        topic: "Calculus",
        front: "State the Fundamental Theorem of Calculus (Part 1).",
        back: "If f is continuous on [a, b] and F(x) = ∫[a to x] f(t)dt, then F'(x) = f(x) for all x in (a, b).",
        hint: "Connecting differentiation and integration.",
        difficulty: "Easy",
        reviews: 5,
        lastReviewed: new Date().toISOString(),
      },
    ],
    settings: {
      dailyGoalHours: 4,
    },
    recommendations: [],
    revisionTasks: [],
    documents: [],
    documentChunks: [],
    ragSessions: [],
    subscriptions: [],
    usageRecords: [],
    paymentTransactions: [],
  };
}

class LocalStore {
  constructor() {
    this.data = getInitialData();
    this.init();
  }

  init() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (fs.existsSync(STORE_PATH)) {
        const raw = fs.readFileSync(STORE_PATH, "utf8");
        this.data = JSON.parse(raw);
        if (this.data.chatSessions) {
          this.data.chatSessions = this.data.chatSessions.filter((s) =>
            !s.messages?.some((m) => m.content && m.content.includes("Study Guide:"))
          );
        }
      } else {
        this.save();
      }
    } catch (err) {
      console.warn("LocalStore using in-memory store:", err.message);
    }
  }

  save() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(STORE_PATH, JSON.stringify(this.data, null, 2), "utf8");
    } catch (err) {
      console.warn("Failed to persist LocalStore to disk:", err.message);
    }
  }

  // Users
  getUserByEmail(email) {
    if (!email) return null;
    const clean = String(email).trim().toLowerCase();
    return this.data.users.find((u) => u.email.toLowerCase() === clean) || null;
  }

  getUserById(id) {
    return this.data.users.find((u) => u.id === id) || null;
  }

  updateUser(userId, { name, semester, institution }) {
    const user = this.data.users.find((u) => u.id === userId);
    if (!user) return null;
    if (typeof name === "string") user.name = name.trim();
    if (typeof semester === "string") user.semester = semester.trim();
    if (typeof institution === "string") user.institution = institution.trim();
    this.save();
    return user;
  }

  createUser({ email, passwordHash, name, semester, institution }) {
    const cleanEmail = String(email).trim().toLowerCase();
    const newUser = {
      id: `usr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      email: cleanEmail,
      passwordHash,
      name: String(name || "").trim(),
      status: "active",
      semester: semester || "",
      institution: institution || "",
      createdAt: new Date().toISOString(),
    };
    this.data.users.push(newUser);
    this.save();
    return newUser;
  }

  updateUserPassword(userId, passwordHash) {
    const user = this.data.users.find((u) => u.id === userId);
    if (!user) return false;
    user.passwordHash = passwordHash;
    user.updatedAt = new Date().toISOString();
    this.save();
    return true;
  }

  createPasswordReset({ userId, email, tokenHash, expiresAt }) {
    if (!this.data.passwordResets) this.data.passwordResets = [];
    const record = {
      id: `pr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      userId,
      email: String(email).trim().toLowerCase(),
      tokenHash,
      expiresAt: new Date(expiresAt).toISOString(),
      usedAt: null,
      createdAt: new Date().toISOString(),
    };
    this.data.passwordResets.push(record);
    this.save();
    return record;
  }

  findValidPasswordReset(tokenHash) {
    if (!this.data.passwordResets) return null;
    const now = new Date();
    return (
      this.data.passwordResets.find(
        (pr) => pr.tokenHash === tokenHash && !pr.usedAt && new Date(pr.expiresAt) > now
      ) || null
    );
  }

  markPasswordResetUsed(id) {
    if (!this.data.passwordResets) return false;
    const item = this.data.passwordResets.find((pr) => pr.id === id);
    if (!item) return false;
    item.usedAt = new Date().toISOString();
    this.save();
    return true;
  }

  // Subjects
  getSubjects(userId) {
    const list = userId
      ? this.data.subjects.filter((s) => String(s.userId) === String(userId))
      : [];
    return list.map((s) => ({ ...s, _id: s.id }));
  }

  createSubject({ userId, name, color, weeklyTarget, targetDailyMinutes }) {
    const cleanName = String(name).trim();
    const wt =
      weeklyTarget != null && Number(weeklyTarget) > 0
        ? Number(weeklyTarget)
        : targetDailyMinutes
        ? Math.max(1, Math.round((Number(targetDailyMinutes) * 7) / 60))
        : 5;
    const newSub = {
      id: `sub_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      userId: userId || null,
      name: cleanName,
      color: color || "#6366f1",
      weeklyTarget: wt,
      targetDailyMinutes: Number(targetDailyMinutes) || Math.max(1, Math.round((wt * 60) / 7)),
    };
    this.data.subjects.push(newSub);
    this.save();
    return { ...newSub, _id: newSub.id };
  }

  updateSubject(id, { name, color, weeklyTarget, targetDailyMinutes }, userId = null) {
    const sub = this.data.subjects.find(
      (s) => (s.id === id || s._id === id) && (!userId || String(s.userId) === String(userId))
    );
    if (!sub) return null;
    const oldName = sub.name;
    if (name) sub.name = String(name).trim();
    if (color) sub.color = color;
    if (weeklyTarget !== undefined && Number(weeklyTarget) > 0) {
      sub.weeklyTarget = Number(weeklyTarget);
      sub.targetDailyMinutes = Math.max(1, Math.round((sub.weeklyTarget * 60) / 7));
    } else if (targetDailyMinutes) {
      sub.targetDailyMinutes = Number(targetDailyMinutes);
      sub.weeklyTarget = Math.max(1, Math.round((sub.targetDailyMinutes * 7) / 60));
    }

    if (name && oldName !== sub.name) {
      this.data.sessions.forEach((sess) => {
        if (sess.subject === oldName && (!userId || String(sess.userId) === String(userId))) {
          sess.subject = sub.name;
        }
      });
    }

    this.save();
    return { ...sub, _id: sub.id };
  }

  deleteSubject(id, userId = null) {
    const idx = this.data.subjects.findIndex(
      (s) => (s.id === id || s._id === id) && (!userId || String(s.userId) === String(userId))
    );
    if (idx === -1) return null;
    const removed = this.data.subjects.splice(idx, 1)[0];
    this.save();
    return removed;
  }

  // Study Sessions
  getStudySessions(userId) {
    return this.data.sessions
      .filter((s) => !userId || s.userId === userId || !s.userId)
      .map((s) => ({ ...s, _id: s.id }));
  }

  saveStudySession({ userId, subject, duration, date }) {
    const newSession = {
      id: `sess_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      userId: userId || null,
      subject: String(subject).trim(),
      duration: Math.round(Number(duration)),
      date: date ? new Date(date).toISOString() : new Date().toISOString(),
    };
    this.data.sessions.unshift(newSession);
    this.save();
    return { ...newSession, _id: newSession.id };
  }

  deleteStudySession(id) {
    const idx = this.data.sessions.findIndex((s) => s.id === id || s._id === id);
    if (idx === -1) return null;
    const removed = this.data.sessions.splice(idx, 1)[0];
    this.save();
    return removed;
  }

  // Active Study Session Management for offline/local resilience
  getActiveStudySession(userId) {
    if (!this.data.activeStudySessions) this.data.activeStudySessions = [];
    const session = this.data.activeStudySessions
      .filter(
        (s) =>
          (!userId || s.userId === userId || !s.userId) &&
          (s.status === "active" || s.status === "paused")
      )
      .sort((a, b) => new Date(b.startedAt) - new Date(a.startedAt))[0];

    if (!session) return null;

    let currentActiveSeconds = session.elapsedSecondsBeforePause || 0;
    if (session.status === "active" && session.startedAt) {
      const now = Date.now();
      const runningSegmentSeconds = Math.max(0, Math.floor((now - new Date(session.startedAt).getTime()) / 1000));
      currentActiveSeconds += runningSegmentSeconds;
    }

    return {
      id: session.id,
      _id: session.id,
      sessionId: session.id,
      subject: session.subject,
      subjectName: session.subject,
      topic: session.topic,
      topicName: session.topic,
      taskId: session.taskId,
      status: session.status,
      plannedDurationMinutes: session.plannedDurationMinutes || 30,
      activeDurationSeconds: currentActiveSeconds,
      duration: currentActiveSeconds,
      startedAt: session.startedAt,
      pausedAt: session.pausedAt,
      notes: session.notes,
    };
  }

  startStudySession({ userId, subject, topic = "General Study", taskId = null, plannedDurationMinutes = 30 }) {
    if (!this.data.activeStudySessions) this.data.activeStudySessions = [];
    // Mark existing active/paused sessions as abandoned to prevent duplicates
    this.data.activeStudySessions.forEach((s) => {
      if ((!userId || s.userId === userId) && (s.status === "active" || s.status === "paused")) {
        s.status = "abandoned";
        s.endedAt = new Date().toISOString();
      }
    });

    const newSession = {
      id: `sess_act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      userId: userId || null,
      subject: String(subject).trim(),
      topic: String(topic || "General Study").trim(),
      taskId: taskId || null,
      plannedDurationMinutes: Number(plannedDurationMinutes) || 30,
      activeDurationSeconds: 0,
      elapsedSecondsBeforePause: 0,
      status: "active",
      startedAt: new Date().toISOString(),
      pausedAt: null,
      endedAt: null,
      notes: "",
      date: new Date().toISOString(),
    };

    this.data.activeStudySessions.unshift(newSession);
    this.save();
    return { ...newSession, _id: newSession.id, sessionId: newSession.id, duration: 0 };
  }

  pauseStudySession(userId, sessionId) {
    if (!this.data.activeStudySessions) this.data.activeStudySessions = [];
    const session = this.data.activeStudySessions.find(
      (s) => (s.id === sessionId || s._id === sessionId) && (!userId || s.userId === userId || !s.userId)
    );
    if (!session) throw new Error("Study session not found");
    if (session.status !== "active") return session;

    const now = Date.now();
    const segment = Math.max(0, Math.floor((now - new Date(session.startedAt).getTime()) / 1000));
    const accumulated = (session.elapsedSecondsBeforePause || 0) + segment;

    session.status = "paused";
    session.pausedAt = new Date().toISOString();
    session.elapsedSecondsBeforePause = accumulated;
    session.activeDurationSeconds = accumulated;
    session.duration = accumulated;
    this.save();
    return { ...session, _id: session.id, sessionId: session.id };
  }

  resumeStudySession(userId, sessionId) {
    if (!this.data.activeStudySessions) this.data.activeStudySessions = [];
    const session = this.data.activeStudySessions.find(
      (s) => (s.id === sessionId || s._id === sessionId) && (!userId || s.userId === userId || !s.userId)
    );
    if (!session) throw new Error("Study session not found");
    if (session.status !== "paused") return session;

    session.status = "active";
    session.startedAt = new Date().toISOString();
    session.pausedAt = null;
    this.save();
    return { ...session, _id: session.id, sessionId: session.id };
  }

  finishStudySession(userId, sessionId, { notes = "", duration = null } = {}) {
    if (!this.data.activeStudySessions) this.data.activeStudySessions = [];
    const session = this.data.activeStudySessions.find(
      (s) => (s.id === sessionId || s._id === sessionId) && (!userId || s.userId === userId || !s.userId)
    );
    if (!session) {
      const fallback = this.saveStudySession({
        userId,
        subject: "General Study",
        duration: duration || 0,
        date: new Date().toISOString(),
      });
      return fallback;
    }

    const now = Date.now();
    let finalActive = session.elapsedSecondsBeforePause || 0;
    if (session.status === "active" && session.startedAt) {
      const segment = Math.max(0, Math.floor((now - new Date(session.startedAt).getTime()) / 1000));
      finalActive += segment;
    }

    if (duration != null && Number(duration) > finalActive) {
      finalActive = Math.round(Number(duration));
    }

    session.status = "completed";
    session.endedAt = new Date().toISOString();
    session.activeDurationSeconds = finalActive;
    session.duration = finalActive;
    if (notes) session.notes = notes;

    this.saveStudySession({
      userId: session.userId,
      subject: session.subject,
      duration: finalActive,
      date: session.startedAt || new Date().toISOString(),
    });

    this.save();
    return { ...session, _id: session.id, sessionId: session.id };
  }

  // Settings
  getSettings(userId) {
    return { dailyGoalHours: this.data.settings?.dailyGoalHours || 6 };
  }

  updateSettings(userId, { dailyGoalHours }) {
    if (!this.data.settings) this.data.settings = {};
    if (dailyGoalHours !== undefined) {
      this.data.settings.dailyGoalHours = Number(dailyGoalHours);
    }
    this.save();
    return this.data.settings;
  }

  // Notes
  getNotes(userId, source = null) {
    let list = this.data.notes.filter((n) => !userId || n.userId === userId || !n.userId);
    if (source) {
      list = list.filter((n) => n.source === source);
    }
    return list.map((n) => ({ ...n, _id: n.id }));
  }

  createNote({ userId, topic, content, source = "ai", videoTitle = "", videoUrl = "", videoId = "", videoTimestamp = "", discipline = "", textbook = "" }) {
    const newNote = {
      id: `note_${Date.now()}`,
      userId: userId || null,
      topic: String(topic).trim(),
      content: String(content).trim(),
      source: source || "ai",
      videoTitle: videoTitle || "",
      videoUrl: videoUrl || "",
      videoId: videoId || "",
      videoTimestamp: videoTimestamp || "",
      discipline: discipline || "",
      textbook: textbook || "",
      bookmarked: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this.data.notes.unshift(newNote);
    this.save();
    return { ...newNote, _id: newNote.id };
  }

  deleteNote(id, userId) {
    const idx = this.data.notes.findIndex((n) => n.id === id || n._id === id);
    if (idx === -1) return null;
    const removed = this.data.notes.splice(idx, 1)[0];
    this.save();
    return removed;
  }

  // Quiz attempts
  getQuizAttempts(userId, filterTopic = null) {
    let list = (this.data.quizAttempts || []).filter(
      (q) => !userId || q.userId === userId || !q.userId
    );
    if (filterTopic) {
      const cleanTopic = String(filterTopic).trim().toLowerCase();
      list = list.filter((q) => q.topic && q.topic.toLowerCase() === cleanTopic);
    }
    return list.map((q) => ({ ...q, _id: q.id }));
  }

  getQuizAttemptById(id, userId = null) {
    const attempt = (this.data.quizAttempts || []).find(
      (q) => (q.id === id || q._id === id) && (!userId || q.userId === userId || !q.userId)
    );
    if (!attempt) return null;
    return { ...attempt, _id: attempt.id };
  }

  saveQuizAttempt({
    userId,
    topic,
    subject = "General",
    difficulty = "medium",
    quizMode = "practice",
    total,
    correct,
    incorrect = null,
    unanswered = 0,
    score = null,
    accuracy = null,
    scorePercent,
    isWeak = false,
    thresholdUsed = 60,
    durationSec = 0,
    answers = [],
    recommendationId = null,
    revisionTaskId = null,
    isFollowUp = false,
    parentAttemptId = null,
  }) {
    const tot = Number(total);
    const corr = Number(correct);
    const unans = Number(unanswered) || 0;
    const incorr = incorrect != null ? Number(incorrect) : Math.max(0, tot - corr - unans);
    const sc = score != null ? Number(score) : corr;
    const acc = accuracy != null ? Number(accuracy) : tot > 0 ? Number(((corr / tot) * 100).toFixed(1)) : 0;
    const pct = scorePercent != null ? Number(scorePercent) : acc;
    const attempt = {
      id: `quiz_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      userId: userId || null,
      topic: String(topic || "General").trim(),
      subject: String(subject || "General").trim(),
      difficulty: String(difficulty || "medium").trim(),
      quizMode: String(quizMode || "practice").trim(),
      total: tot,
      correct: corr,
      incorrect: incorr,
      unanswered: unans,
      score: sc,
      accuracy: acc,
      scorePercent: pct,
      isWeak: Boolean(isWeak),
      thresholdUsed: Number(thresholdUsed) || 60,
      durationSec: Number(durationSec) || 0,
      answers: Array.isArray(answers) ? answers : [],
      recommendationId,
      revisionTaskId,
      isFollowUp: Boolean(isFollowUp),
      parentAttemptId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    if (!this.data.quizAttempts) this.data.quizAttempts = [];
    this.data.quizAttempts.unshift(attempt);
    this.save();
    return { ...attempt, _id: attempt.id };
  }

  // Recommendations
  getRecommendations(userId, topic = null) {
    if (!this.data.recommendations) this.data.recommendations = [];
    let list = this.data.recommendations.filter(
      (r) => !userId || r.userId === userId || !r.userId
    );
    if (topic) {
      const cleanTopic = String(topic).trim().toLowerCase();
      list = list.filter((r) => r.topic && r.topic.toLowerCase() === cleanTopic);
    }
    return list.map((r) => ({ ...r, _id: r.id }));
  }

  createRecommendation({
    userId,
    ruleId,
    ruleName,
    subjectId = null,
    subjectName = "",
    topic,
    priority = "medium",
    recommendation,
    reason,
    evidence,
    recommendedDuration = 30,
    status = "pending",
    quizAttemptId = null,
    revisionTaskId = null,
  }) {
    if (!this.data.recommendations) this.data.recommendations = [];
    const newRec = {
      id: `rec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      userId: userId || null,
      ruleId: String(ruleId || "RULE_QUIZ"),
      ruleName: String(ruleName || "Quiz Recommendation"),
      subjectId,
      subjectName,
      topic: String(topic || "General").trim(),
      priority,
      recommendation: String(recommendation || "").trim(),
      reason: String(reason || "").trim(),
      evidence: String(evidence || "").trim(),
      recommendedDuration: Number(recommendedDuration) || 30,
      status: status || "pending",
      quizAttemptId,
      revisionTaskId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      completedAt: null,
    };
    this.data.recommendations.unshift(newRec);
    this.save();
    return { ...newRec, _id: newRec.id };
  }

  updateRecommendationStatus(id, status) {
    if (!this.data.recommendations) this.data.recommendations = [];
    const rec = this.data.recommendations.find((r) => r.id === id || r._id === id);
    if (!rec) return null;
    rec.status = status;
    rec.updatedAt = new Date().toISOString();
    if (status === "completed") {
      rec.completedAt = new Date().toISOString();
    }
    this.save();
    return { ...rec, _id: rec.id };
  }

  // Revision Tasks
  getRevisionTasks(userId, topic = null, status = null) {
    if (!this.data.revisionTasks) this.data.revisionTasks = [];
    let list = this.data.revisionTasks.filter(
      (t) => !userId || t.userId === userId || !t.userId
    );
    if (topic) {
      const cleanTopic = String(topic).trim().toLowerCase();
      list = list.filter((t) => t.topic && t.topic.toLowerCase() === cleanTopic);
    }
    if (status) {
      list = list.filter((t) => t.status === status);
    }
    return list.map((t) => ({ ...t, _id: t.id }));
  }

  createRevisionTask({
    userId,
    topic,
    title,
    description = "",
    estimatedMinutes = 30,
    status = "pending",
    sourceAttemptId = null,
    recommendationId = null,
    missedConcepts = [],
  }) {
    if (!this.data.revisionTasks) this.data.revisionTasks = [];
    const newTask = {
      id: `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      userId: userId || null,
      topic: String(topic || "General").trim(),
      title: String(title || `Revision: ${topic}`).trim(),
      description: String(description || "").trim(),
      estimatedMinutes: Number(estimatedMinutes) || 30,
      status: status || "pending",
      sourceAttemptId,
      recommendationId,
      missedConcepts: Array.isArray(missedConcepts) ? missedConcepts : [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      completedAt: null,
    };
    this.data.revisionTasks.unshift(newTask);
    this.save();
    return { ...newTask, _id: newTask.id };
  }

  updateRevisionTaskStatus(id, status) {
    if (!this.data.revisionTasks) this.data.revisionTasks = [];
    const task = this.data.revisionTasks.find((t) => t.id === id || t._id === id);
    if (!task) return null;
    task.status = status;
    task.updatedAt = new Date().toISOString();
    if (status === "completed") {
      task.completedAt = new Date().toISOString();
    } else {
      task.completedAt = null;
    }
    this.save();
    return { ...task, _id: task.id };
  }

  deleteRevisionTask(id, userId = null) {
    if (!this.data.revisionTasks) this.data.revisionTasks = [];
    const idx = this.data.revisionTasks.findIndex(
      (t) => (t.id === id || t._id === id) && (!userId || t.userId === userId || !t.userId)
    );
    if (idx === -1) return false;
    this.data.revisionTasks.splice(idx, 1);
    this.save();
    return true;
  }

  // Saved Videos
  getSavedVideos(userId) {
    if (!this.data.savedVideos) this.data.savedVideos = [];
    return this.data.savedVideos
      .filter((v) => !userId || v.userId === userId || !v.userId)
      .map((v) => ({ ...v, _id: v.id }));
  }

  saveVideo(userId, { videoId, title, channelTitle, thumbnail, subject, language }) {
    if (!this.data.savedVideos) this.data.savedVideos = [];
    const existing = this.data.savedVideos.find(
      (v) => (!userId || v.userId === userId || !v.userId) && v.videoId === videoId
    );
    if (existing) {
      if (title) existing.title = title;
      if (channelTitle) existing.channelTitle = channelTitle;
      if (thumbnail) existing.thumbnail = thumbnail;
      if (subject) existing.subject = subject;
      if (language) existing.language = language;
      this.save();
      return { ...existing, _id: existing.id };
    }
    const newVid = {
      id: `vid_${Date.now()}`,
      userId: userId || null,
      videoId,
      title: title || "",
      channelTitle: channelTitle || "",
      thumbnail: thumbnail || "",
      subject: subject || "",
      language: language || "en",
      createdAt: new Date().toISOString(),
    };
    this.data.savedVideos.unshift(newVid);
    this.save();
    return { ...newVid, _id: newVid.id };
  }

  deleteSavedVideo(userId, videoId) {
    if (!this.data.savedVideos) this.data.savedVideos = [];
    const idx = this.data.savedVideos.findIndex(
      (v) => (!userId || v.userId === userId || !v.userId) && (v.videoId === videoId || v.id === videoId)
    );
    if (idx === -1) return false;
    this.data.savedVideos.splice(idx, 1);
    this.save();
    return true;
  }

  // Chat sessions
  getChatSessions(userId) {
    if (!this.data.chatSessions) this.data.chatSessions = [];
    return this.data.chatSessions
      .filter((s) => !userId || s.userId === userId || !s.userId)
      .map((s) => ({ _id: s.id, id: s.id, title: s.title, updatedAt: s.updatedAt, createdAt: s.createdAt }));
  }

  getChatSession(id, userId) {
    if (!this.data.chatSessions) this.data.chatSessions = [];
    const s = this.data.chatSessions.find((s) => s.id === id || s._id === id);
    if (!s) return null;
    return { ...s, _id: s.id };
  }

  createChatSession(userId, title) {
    if (!this.data.chatSessions) this.data.chatSessions = [];
    const newSession = {
      id: `chat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      userId: userId || null,
      title: title || "New Chat",
      messages: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this.data.chatSessions.unshift(newSession);
    this.save();
    return { ...newSession, _id: newSession.id };
  }

  addChatMessage(id, { role, content }) {
    if (!this.data.chatSessions) this.data.chatSessions = [];
    const s = this.data.chatSessions.find((s) => s.id === id || s._id === id);
    if (!s) return null;
    s.messages.push({ role, content, ts: new Date().toISOString(), bookmarked: false });
    s.updatedAt = new Date().toISOString();
    this.save();
    return s;
  }

  bookmarkChatMessage(id, messageIndex, bookmarked) {
    if (!this.data.chatSessions) this.data.chatSessions = [];
    const s = this.data.chatSessions.find((s) => s.id === id || s._id === id);
    if (!s || !s.messages[messageIndex]) return null;
    s.messages[messageIndex].bookmarked = Boolean(bookmarked);
    this.save();
    return s;
  }

  deleteChatSession(id, userId) {
    if (!this.data.chatSessions) this.data.chatSessions = [];
    const idx = this.data.chatSessions.findIndex(
      (s) => (s.id === id || s._id === id) && (!userId || s.userId === userId || !s.userId)
    );
    if (idx !== -1) {
      this.data.chatSessions.splice(idx, 1);
      this.save();
      return true;
    }
    return false;
  }

  // Flashcards
  getFlashcards(userId) {
    if (!this.data.flashcards) this.data.flashcards = [];
    return this.data.flashcards
      .filter((f) => !userId || f.userId === userId || !f.userId)
      .map((f) => ({ ...f, _id: f.id }));
  }

  saveFlashcards(userId, cards) {
    if (!this.data.flashcards) this.data.flashcards = [];
    const added = [];
    for (const c of cards) {
      const card = {
        id: `fc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        userId: userId || null,
        topic: String(c.topic || "General").trim(),
        front: String(c.front || "").trim(),
        back: String(c.back || "").trim(),
        hint: String(c.hint || "").trim(),
        difficulty: c.difficulty || "Medium",
        reviews: 0,
        lastReviewed: null,
        createdAt: new Date().toISOString(),
      };
      this.data.flashcards.unshift(card);
      added.push({ ...card, _id: card.id });
    }
    this.save();
    return added;
  }

  deleteFlashcard(userId, id) {
    if (!this.data.flashcards) this.data.flashcards = [];
    const idx = this.data.flashcards.findIndex(
      (f) => (!userId || f.userId === userId || !f.userId) && (f.id === id || f._id === id)
    );
    if (idx === -1) return false;
    this.data.flashcards.splice(idx, 1);
    this.save();
    return true;
  }

  reviewFlashcard(userId, id, rating) {
    if (!this.data.flashcards) this.data.flashcards = [];
    const card = this.data.flashcards.find(
      (f) => (!userId || f.userId === userId || !f.userId) && (f.id === id || f._id === id)
    );
    if (!card) return null;
    card.reviews = (card.reviews || 0) + 1;
    card.lastReviewed = new Date().toISOString();
    if (rating === "easy") card.difficulty = "Easy";
    if (rating === "hard") card.difficulty = "Hard";
    this.save();
    return { ...card, _id: card.id };
  }

  // Documents & RAG
  getDocuments(userId) {
    if (!this.data.documents) this.data.documents = [];
    return this.data.documents
      .filter((d) => !userId || d.userId === userId)
      .map((d) => ({ ...d, _id: d.id }));
  }

  getDocumentById(id, userId = null) {
    if (!this.data.documents) this.data.documents = [];
    const doc = this.data.documents.find(
      (d) => (d.id === id || d._id === id) && (!userId || d.userId === userId)
    );
    if (!doc) return null;
    return { ...doc, _id: doc.id };
  }

  saveDocument({ userId, originalName, filename, fileSize, mimeType, pageCount = 0, chunkCount = 0 }) {
    if (!this.data.documents) this.data.documents = [];
    const newDoc = {
      id: `doc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      userId: userId || null,
      originalName: String(originalName || "Document.pdf").trim(),
      filename: String(filename || "").trim(),
      fileSize: Number(fileSize) || 0,
      mimeType: mimeType || "application/pdf",
      pageCount: Number(pageCount) || 0,
      chunkCount: Number(chunkCount) || 0,
      status: "ready",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this.data.documents.unshift(newDoc);
    this.save();
    return { ...newDoc, _id: newDoc.id };
  }

  deleteDocument(id, userId = null) {
    if (!this.data.documents) this.data.documents = [];
    const idx = this.data.documents.findIndex(
      (d) => (d.id === id || d._id === id) && (!userId || d.userId === userId)
    );
    if (idx === -1) return false;
    const removed = this.data.documents.splice(idx, 1)[0];
    this.deleteDocumentChunks(removed.id, userId);
    this.save();
    return true;
  }

  // Document Chunks
  getDocumentChunks(userId, documentId = null) {
    if (!this.data.documentChunks) this.data.documentChunks = [];
    let list = this.data.documentChunks.filter(
      (c) => !userId || c.userId === userId
    );
    if (documentId) {
      list = list.filter((c) => c.documentId === documentId);
    }
    return list.map((c) => ({ ...c, _id: c.id }));
  }

  saveDocumentChunks(chunks = []) {
    if (!this.data.documentChunks) this.data.documentChunks = [];
    const saved = [];
    for (const c of chunks) {
      const newChunk = {
        id: `chunk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        userId: c.userId || null,
        documentId: c.documentId,
        documentName: c.documentName,
        pageNumber: c.pageNumber,
        chunkIndex: c.chunkIndex,
        text: c.text,
        embedding: c.embedding || [],
        embeddingProvider: c.embeddingProvider || "local",
        tokenCount: c.tokenCount || 0,
        createdAt: new Date().toISOString(),
      };
      this.data.documentChunks.push(newChunk);
      saved.push({ ...newChunk, _id: newChunk.id });
    }
    this.save();
    return saved;
  }

  deleteDocumentChunks(documentId, userId = null) {
    if (!this.data.documentChunks) this.data.documentChunks = [];
    this.data.documentChunks = this.data.documentChunks.filter(
      (c) => (c.documentId !== documentId && c._id !== documentId) || (userId && c.userId !== userId)
    );
    this.save();
    return true;
  }

  // RAG Chat Sessions
  getRAGSessions(userId) {
    if (!this.data.ragSessions) this.data.ragSessions = [];
    return this.data.ragSessions
      .filter((s) => !userId || s.userId === userId)
      .map((s) => ({ ...s, _id: s.id }));
  }

  getRAGSession(id, userId = null) {
    if (!this.data.ragSessions) this.data.ragSessions = [];
    const s = this.data.ragSessions.find(
      (s) => (s.id === id || s._id === id) && (!userId || s.userId === userId)
    );
    if (!s) return null;
    return { ...s, _id: s.id };
  }

  saveRAGSession({ userId, title = "RAG Study Session", documentIds = [] }) {
    if (!this.data.ragSessions) this.data.ragSessions = [];
    const newSession = {
      id: `ragsess_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      userId: userId || null,
      title: title || "RAG Study Session",
      documentIds: Array.isArray(documentIds) ? documentIds : [],
      messages: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this.data.ragSessions.unshift(newSession);
    this.save();
    return { ...newSession, _id: newSession.id };
  }

  addRAGMessage(id, message) {
    if (!this.data.ragSessions) this.data.ragSessions = [];
    const s = this.data.ragSessions.find((s) => s.id === id || s._id === id);
    if (!s) return null;
    s.messages.push({
      ...message,
      ts: new Date().toISOString(),
    });
    s.updatedAt = new Date().toISOString();
    this.save();
    return s;
  }

  deleteRAGSession(id, userId = null) {
    if (!this.data.ragSessions) this.data.ragSessions = [];
    const idx = this.data.ragSessions.findIndex(
      (s) => (s.id === id || s._id === id) && (!userId || s.userId === userId)
    );
    if (idx === -1) return false;
    this.data.ragSessions.splice(idx, 1);
    this.save();
    return true;
  }

  // Subscriptions
  getSubscription(userId) {
    if (!this.data.subscriptions) this.data.subscriptions = [];
    const sub = this.data.subscriptions.find((s) => String(s.userId) === String(userId));
    return sub ? { ...sub } : null;
  }

  upsertSubscription(userId, patch) {
    if (!this.data.subscriptions) this.data.subscriptions = [];
    const uid = String(userId);
    const idx = this.data.subscriptions.findIndex((s) => String(s.userId) === uid);
    const now = new Date().toISOString();
    if (idx === -1) {
      const record = {
        _id: `sub_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        userId: uid,
        planId: "free",
        billingCycle: "monthly",
        status: "active",
        currentPeriodStart: now,
        currentPeriodEnd: null,
        cancelAtPeriodEnd: false,
        cancelledAt: null,
        scheduledPlanId: null,
        scheduledBillingCycle: null,
        gateway: "none",
        lastOrderId: null,
        lastPaymentId: null,
        pendingOrderId: null,
        pendingPlanId: null,
        pendingBillingCycle: null,
        metadata: {},
        createdAt: now,
        updatedAt: now,
        ...patch,
      };
      this.data.subscriptions.push(record);
      this.save();
      return { ...record };
    }
    this.data.subscriptions[idx] = {
      ...this.data.subscriptions[idx],
      ...patch,
      updatedAt: now,
    };
    this.save();
    return { ...this.data.subscriptions[idx] };
  }

  // Usage Records
  getUsageRecord(userId, periodKey) {
    if (!this.data.usageRecords) this.data.usageRecords = [];
    const uid = String(userId);
    const rec = this.data.usageRecords.find((u) => String(u.userId) === uid && u.periodKey === periodKey);
    return rec ? { ...rec } : null;
  }

  upsertUsageRecord(userId, periodKey, updater) {
    if (!this.data.usageRecords) this.data.usageRecords = [];
    const uid = String(userId);
    let idx = this.data.usageRecords.findIndex((u) => String(u.userId) === uid && u.periodKey === periodKey);
    const now = new Date().toISOString();
    if (idx === -1) {
      const fresh = {
        _id: `usage_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        userId: uid,
        periodKey,
        periodStart: now,
        periodEnd: now,
        aiNotes: 0,
        aiChat: 0,
        aiQuiz: 0,
        documentUploads: 0,
        processedKeys: [],
        createdAt: now,
        updatedAt: now,
      };
      const next = typeof updater === "function" ? updater(fresh) : { ...fresh, ...updater };
      this.data.usageRecords.push(next);
      this.save();
      return { ...next };
    }
    const existing = { ...this.data.usageRecords[idx] };
    const next = typeof updater === "function" ? updater(existing) : { ...existing, ...updater };
    next.updatedAt = now;
    this.data.usageRecords[idx] = next;
    this.save();
    return { ...next };
  }

  // Payment Transactions
  getPaymentTransactions(userId, limit = 25) {
    if (!this.data.paymentTransactions) this.data.paymentTransactions = [];
    const uid = String(userId);
    return this.data.paymentTransactions
      .filter((t) => String(t.userId) === uid)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, limit)
      .map((t) => ({ ...t }));
  }

  findPaymentByOrderOrPaymentId({ razorpayOrderId, razorpayPaymentId }) {
    if (!this.data.paymentTransactions) this.data.paymentTransactions = [];
    return (
      this.data.paymentTransactions.find(
        (t) =>
          (razorpayPaymentId && t.razorpayPaymentId === razorpayPaymentId) ||
          (razorpayOrderId && t.razorpayOrderId === razorpayOrderId)
      ) || null
    );
  }

  createPaymentTransaction(doc) {
    if (!this.data.paymentTransactions) this.data.paymentTransactions = [];
    const now = new Date().toISOString();
    const record = {
      _id: `pay_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      createdAt: now,
      updatedAt: now,
      ...doc,
    };
    this.data.paymentTransactions.unshift(record);
    this.save();
    return { ...record };
  }

  updatePaymentTransaction(match, patch) {
    if (!this.data.paymentTransactions) this.data.paymentTransactions = [];
    const idx = this.data.paymentTransactions.findIndex((t) => {
      if (match._id && t._id === match._id) return true;
      if (match.razorpayOrderId && t.razorpayOrderId === match.razorpayOrderId) return true;
      if (match.razorpayPaymentId && t.razorpayPaymentId === match.razorpayPaymentId) return true;
      return false;
    });
    if (idx === -1) return null;
    this.data.paymentTransactions[idx] = {
      ...this.data.paymentTransactions[idx],
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    this.save();
    return { ...this.data.paymentTransactions[idx] };
  }
}

export const localStore = new LocalStore();
