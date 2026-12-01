import mongoose from "mongoose";
import StudySession from "../models/StudySession.js";
import Task from "../models/Task.js";
import { localStore } from "../lib/localStore.js";

export class StudyTrackingService {
  /**
   * Retrieves any active or paused session for a user to recover after page reload.
   */
  static async getActiveSession(userId) {
    if (mongoose.connection.readyState !== 1) {
      return localStore.getActiveStudySession(userId);
    }

    const session = await StudySession.findOne({
      userId,
      status: { $in: ["active", "paused"] },
    }).sort({ startedAt: -1 });

    if (!session) return null;

    // Calculate live active duration in seconds based on timestamps
    let currentActiveSeconds = session.elapsedSecondsBeforePause || 0;
    if (session.status === "active" && session.startedAt) {
      const now = new Date();
      // If resumed after pause, session.startedAt was updated to resume time
      const runningSegmentSeconds = Math.max(
        0,
        Math.floor((now.getTime() - new Date(session.startedAt).getTime()) / 1000)
      );
      currentActiveSeconds += runningSegmentSeconds;
    }

    return {
      id: session._id,
      _id: session._id,
      sessionId: session._id,
      subject: session.subject,
      subjectName: session.subject,
      topic: session.topic,
      topicName: session.topic,
      taskId: session.taskId,
      status: session.status,
      plannedDurationMinutes: session.plannedDurationMinutes || 30,
      activeDurationSeconds: currentActiveSeconds,
      duration: currentActiveSeconds,
      elapsedSecondsBeforePause: session.elapsedSecondsBeforePause || 0,
      startedAt: session.startedAt,
      pausedAt: session.pausedAt,
      notes: session.notes || "",
    };
  }

  /**
   * Starts a new study session. Prevents duplicate active sessions by auto-abandoning previous.
   */
  static async startSession(
    userId,
    { subject, topic = "General Study", taskId = null, plannedDurationMinutes = 30 }
  ) {
    if (!subject || typeof subject !== "string") {
      throw new Error("Subject is required to start a study session");
    }

    if (mongoose.connection.readyState !== 1) {
      return localStore.startStudySession({
        userId,
        subject,
        topic,
        taskId,
        plannedDurationMinutes,
      });
    }

    // End or pause any existing running session to prevent duplicates
    await StudySession.updateMany(
      { userId, status: { $in: ["active", "paused"] } },
      { $set: { status: "abandoned", endedAt: new Date() } }
    );

    const now = new Date();
    const session = await StudySession.create({
      userId,
      subject: subject.trim(),
      topic: topic ? topic.trim() : "General Study",
      taskId: taskId || null,
      plannedDurationMinutes: Number(plannedDurationMinutes) || 30,
      activeDurationSeconds: 0,
      elapsedSecondsBeforePause: 0,
      duration: 0,
      status: "active",
      startedAt: now,
      date: now,
    });

    if (taskId) {
      await Task.findByIdAndUpdate(taskId, { status: "In Progress" }).catch(() => {});
    }

    return {
      id: session._id,
      _id: session._id,
      sessionId: session._id,
      subject: session.subject,
      subjectName: session.subject,
      topic: session.topic,
      topicName: session.topic,
      taskId: session.taskId,
      status: session.status,
      plannedDurationMinutes: session.plannedDurationMinutes,
      activeDurationSeconds: 0,
      duration: 0,
      startedAt: session.startedAt,
      pausedAt: null,
      notes: "",
    };
  }

  /**
   * Pauses an active session, calculating accumulated time using anchor timestamps.
   */
  static async pauseSession(userId, sessionId) {
    if (mongoose.connection.readyState !== 1) {
      return localStore.pauseStudySession(userId, sessionId);
    }

    const session = await StudySession.findOne({ _id: sessionId, userId });
    if (!session) throw new Error("Study session not found");
    if (session.status !== "active") return session; // already paused or completed

    const now = new Date();
    const segment = Math.max(
      0,
      Math.floor((now.getTime() - new Date(session.startedAt).getTime()) / 1000)
    );
    const accumulated = (session.elapsedSecondsBeforePause || 0) + segment;

    session.status = "paused";
    session.pausedAt = now;
    session.elapsedSecondsBeforePause = accumulated;
    session.activeDurationSeconds = accumulated;
    session.duration = accumulated; // legacy field compatibility
    await session.save();

    return {
      id: session._id,
      _id: session._id,
      sessionId: session._id,
      subject: session.subject,
      subjectName: session.subject,
      topic: session.topic,
      topicName: session.topic,
      status: session.status,
      activeDurationSeconds: accumulated,
      duration: accumulated,
      pausedAt: session.pausedAt,
      notes: session.notes,
    };
  }

  /**
   * Resumes a paused session.
   */
  static async resumeSession(userId, sessionId) {
    if (mongoose.connection.readyState !== 1) {
      return localStore.resumeStudySession(userId, sessionId);
    }

    const session = await StudySession.findOne({ _id: sessionId, userId });
    if (!session) throw new Error("Study session not found");
    if (session.status !== "paused") return session;

    const now = new Date();
    session.status = "active";
    session.startedAt = now; // New segment start
    session.pausedAt = null;
    await session.save();

    return {
      id: session._id,
      _id: session._id,
      sessionId: session._id,
      subject: session.subject,
      subjectName: session.subject,
      topic: session.topic,
      topicName: session.topic,
      status: session.status,
      activeDurationSeconds: session.elapsedSecondsBeforePause || 0,
      duration: session.elapsedSecondsBeforePause || 0,
      startedAt: session.startedAt,
      pausedAt: null,
      notes: session.notes,
    };
  }

  /**
   * Finishes an active or paused session, guaranteeing frontend/backend duration agreement.
   */
  static async finishSession(userId, sessionId, { notes = "", duration = null, finalActiveSeconds = null } = {}) {
    const overrideDuration = duration != null ? duration : finalActiveSeconds;
    if (mongoose.connection.readyState !== 1) {
      return localStore.finishStudySession(userId, sessionId, { notes, duration: overrideDuration });
    }

    const session = await StudySession.findOne({ _id: sessionId, userId });
    if (!session) throw new Error("Study session not found");
    if (session.status === "completed") return session;

    const now = new Date();
    let finalActive = session.elapsedSecondsBeforePause || 0;
    if (session.status === "active" && session.startedAt) {
      const segment = Math.max(
        0,
        Math.floor((now.getTime() - new Date(session.startedAt).getTime()) / 1000)
      );
      finalActive += segment;
    }

    // If client supplied accurate frontend elapsed duration and it is higher, honor it
    if (overrideDuration != null && Number(overrideDuration) > finalActive) {
      finalActive = Math.round(Number(overrideDuration));
    }

    session.status = "completed";
    session.endedAt = now;
    session.activeDurationSeconds = finalActive;
    session.duration = finalActive;
    if (notes) session.notes = notes;
    await session.save();

    if (session.taskId) {
      await Task.findByIdAndUpdate(session.taskId, {
        status: "Completed",
        completedAt: now,
      }).catch(() => {});
    }

    return {
      id: session._id,
      _id: session._id,
      sessionId: session._id,
      subject: session.subject,
      subjectName: session.subject,
      topic: session.topic,
      topicName: session.topic,
      status: session.status,
      activeDurationSeconds: finalActive,
      duration: finalActive,
      startedAt: session.startedAt,
      endedAt: session.endedAt,
      notes: session.notes,
    };
  }

  /**
   * Gets session history for analytics and lists.
   */
  static async getHistory(userId, { limit = 50, subject = null } = {}) {
    if (mongoose.connection.readyState !== 1) {
      const localSessions = localStore.getStudySessions(userId);
      const filtered = subject ? localSessions.filter((s) => s.subject === subject) : localSessions;
      return filtered.slice(0, Number(limit) || 50);
    }

    const query = { userId };
    if (subject) query.subject = subject;

    const sessions = await StudySession.find(query)
      .sort({ date: -1, startedAt: -1 })
      .limit(Number(limit) || 50);

    return sessions;
  }
}
