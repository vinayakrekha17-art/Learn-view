import { useState, useRef, useEffect, useCallback } from "react";
import api from "../api/client";
import studySenseStore from "../data/studySenseStore";

const TIMER_STORAGE_KEY = "studysense_active_timer_v2";
const PENDING_SESSIONS_KEY = "studysense_pending_finished_sessions_v2";

export function useStudyTimer(onSessionSaved) {
  const [seconds, setSeconds] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [subject, setSubject] = useState("");
  const [topic, setTopic] = useState("");
  const [sessionId, setSessionId] = useState(null);

  // Mutable reference holding current state for accurate timestamp math
  const timerStateRef = useRef({
    sessionId: null,
    subject: "",
    topic: "",
    isRunning: false,
    accumulatedSeconds: 0,
    segmentStartTimestamp: null,
  });

  const intervalRef = useRef(null);

  // Computes precise elapsed seconds from wall-clock timestamps
  const computeElapsedSeconds = useCallback(() => {
    const state = timerStateRef.current;
    if (!state.isRunning || !state.segmentStartTimestamp) {
      return state.accumulatedSeconds || 0;
    }
    const segmentSeconds = Math.max(
      0,
      Math.floor((Date.now() - state.segmentStartTimestamp) / 1000)
    );
    return (state.accumulatedSeconds || 0) + segmentSeconds;
  }, []);

  // Persists current timer anchor to localStorage
  const persistToStorage = useCallback(() => {
    try {
      const state = timerStateRef.current;
      if (state.sessionId || state.accumulatedSeconds > 0 || state.isRunning) {
        localStorage.setItem(
          TIMER_STORAGE_KEY,
          JSON.stringify({
            sessionId: state.sessionId,
            subject: state.subject,
            topic: state.topic,
            isRunning: state.isRunning,
            accumulatedSeconds: state.accumulatedSeconds,
            segmentStartTimestamp: state.segmentStartTimestamp,
            lastSavedTimestamp: Date.now(),
          })
        );
      } else {
        localStorage.removeItem(TIMER_STORAGE_KEY);
      }
    } catch {
      // Ignore quota errors
    }
  }, []);

  // Syncs any pending sessions that failed due to previous network dropouts
  const flushPendingSessions = useCallback(async () => {
    try {
      const rawPending = localStorage.getItem(PENDING_SESSIONS_KEY);
      if (!rawPending) return;
      const pendingList = JSON.parse(rawPending);
      if (!Array.isArray(pendingList) || pendingList.length === 0) return;

      const remaining = [];
      for (const item of pendingList) {
        try {
          if (item.sessionId) {
            await api.post(`/api/v1/sessions/${item.sessionId}/finish`, {
              notes: item.notes || "Recovered offline session",
              duration: item.duration,
            });
          } else {
            await api.post("/api/study/save", {
              subject: item.subject || "General Study",
              duration: item.duration,
              date: item.date,
            });
          }
        } catch {
          remaining.push(item);
        }
      }

      if (remaining.length > 0) {
        localStorage.setItem(PENDING_SESSIONS_KEY, JSON.stringify(remaining));
      } else {
        localStorage.removeItem(PENDING_SESSIONS_KEY);
      }
    } catch {
      // Ignore parse/storage issues
    }
  }, []);

  // 1. Instant Reload Recovery & Backend Reconcile on Mount
  useEffect(() => {
    let cancelled = false;

    // A. Instant Local Storage Hydration (Zero flicker, preserves seconds across refresh/reopen)
    try {
      const saved = localStorage.getItem(TIMER_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        timerStateRef.current = {
          sessionId: parsed.sessionId || null,
          subject: parsed.subject || "",
          topic: parsed.topic || "",
          isRunning: Boolean(parsed.isRunning),
          accumulatedSeconds: parsed.accumulatedSeconds || 0,
          segmentStartTimestamp: parsed.segmentStartTimestamp || null,
        };

        setSessionId(parsed.sessionId || null);
        setSubject(parsed.subject || "");
        setTopic(parsed.topic || "");
        setIsRunning(Boolean(parsed.isRunning));

        const initialElapsed = computeElapsedSeconds();
        setSeconds(initialElapsed);

        if (parsed.isRunning) {
          if (intervalRef.current) clearInterval(intervalRef.current);
          intervalRef.current = setInterval(() => {
            const currentSecs = computeElapsedSeconds();
            setSeconds(currentSecs);
            persistToStorage();
          }, 1000);
        }
      }
    } catch {
      // Fallback cleanly
    }

    // Flush any queued offline saves
    void flushPendingSessions();

    // B. Reconcile with authoritative Backend Session
    (async () => {
      try {
        const { data } = await api.get("/api/v1/sessions/active");
        if (cancelled) return;

        if (data.session) {
          const sess = data.session;
          const recoveredId = sess.id || sess._id || sess.sessionId;
          const isActive = sess.status === "active";
          const accumulated = sess.elapsedSecondsBeforePause || 0;
          const segmentStart = isActive && sess.startedAt ? new Date(sess.startedAt).getTime() : null;

          timerStateRef.current = {
            sessionId: recoveredId,
            subject: sess.subject || sess.subjectName || "",
            topic: sess.topic || sess.topicName || "",
            isRunning: isActive,
            accumulatedSeconds: accumulated,
            segmentStartTimestamp: segmentStart,
          };

          setSessionId(recoveredId);
          setSubject(sess.subject || sess.subjectName || "");
          setTopic(sess.topic || sess.topicName || "");
          setIsRunning(isActive);

          const liveElapsed = computeElapsedSeconds();
          setSeconds(liveElapsed);
          persistToStorage();

          if (isActive) {
            if (intervalRef.current) clearInterval(intervalRef.current);
            intervalRef.current = setInterval(() => {
              const currentSecs = computeElapsedSeconds();
              setSeconds(currentSecs);
              persistToStorage();
            }, 1000);
          } else {
            if (intervalRef.current) {
              clearInterval(intervalRef.current);
              intervalRef.current = null;
            }
          }
        }
      } catch (err) {
        // Offline resilience: local timer continues seamlessly
      }
    })();

    return () => {
      cancelled = true;
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [computeElapsedSeconds, persistToStorage, flushPendingSessions]);

  // 2. Start / Resume Timer
  const startTimer = useCallback(
    async (options = {}) => {
      if (timerStateRef.current.isRunning) return;

      const currentSubj = subject || timerStateRef.current.subject || "General Study";
      const currentTop = topic || timerStateRef.current.topic || "";
      const existingSessionId = sessionId || timerStateRef.current.sessionId;

      if (existingSessionId) {
        // Resuming existing paused session
        timerStateRef.current.isRunning = true;
        timerStateRef.current.segmentStartTimestamp = Date.now();
        setIsRunning(true);
        persistToStorage();

        if (intervalRef.current) clearInterval(intervalRef.current);
        intervalRef.current = setInterval(() => {
          setSeconds(computeElapsedSeconds());
          persistToStorage();
        }, 1000);

        try {
          const { data } = await api.post(`/api/v1/sessions/${existingSessionId}/resume`);
          if (data.session) {
            const sess = data.session;
            timerStateRef.current.accumulatedSeconds =
              sess.activeDurationSeconds || sess.duration || timerStateRef.current.accumulatedSeconds;
            if (sess.startedAt) {
              timerStateRef.current.segmentStartTimestamp = new Date(sess.startedAt).getTime();
            }
            setSeconds(computeElapsedSeconds());
            persistToStorage();
          }
        } catch (e) {
          console.warn("Backend session resume error, running in offline mode:", e.message);
        }
      } else {
        // Starting brand new session
        timerStateRef.current = {
          sessionId: null,
          subject: currentSubj,
          topic: currentTop,
          isRunning: true,
          accumulatedSeconds: 0,
          segmentStartTimestamp: Date.now(),
        };

        setSubject(currentSubj);
        setTopic(currentTop);
        setIsRunning(true);
        setSeconds(0);
        persistToStorage();

        if (intervalRef.current) clearInterval(intervalRef.current);
        intervalRef.current = setInterval(() => {
          setSeconds(computeElapsedSeconds());
          persistToStorage();
        }, 1000);

        try {
          const { data } = await api.post("/api/v1/sessions/start", {
            subject: currentSubj,
            topic: currentTop,
            taskId: options.taskId || null,
            plannedDurationMinutes: options.plannedDurationMinutes || 30,
          });

          if (data.session) {
            const sid = data.session.id || data.session._id || data.session.sessionId;
            timerStateRef.current.sessionId = sid;
            setSessionId(sid);
            persistToStorage();
          }
        } catch (e) {
          console.warn("Backend session start error, running in offline mode:", e.message);
        }
      }
    },
    [sessionId, subject, topic, computeElapsedSeconds, persistToStorage]
  );

  // 3. Pause Timer
  const pauseTimer = useCallback(async () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    const currentElapsed = computeElapsedSeconds();
    timerStateRef.current.accumulatedSeconds = currentElapsed;
    timerStateRef.current.segmentStartTimestamp = null;
    timerStateRef.current.isRunning = false;

    setIsRunning(false);
    setSeconds(currentElapsed);
    persistToStorage();

    const sid = sessionId || timerStateRef.current.sessionId;
    if (sid) {
      try {
        await api.post(`/api/v1/sessions/${sid}/pause`);
      } catch (e) {
        console.warn("Backend session pause error:", e.message);
      }
    }
  }, [sessionId, computeElapsedSeconds, persistToStorage]);

  // 4. Stop / Finish Timer
  const stopTimer = useCallback(
    async (notes = "") => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }

      const finalDuration = computeElapsedSeconds();
      const currentSubj = subject || timerStateRef.current.subject || "General Study";
      const sid = sessionId || timerStateRef.current.sessionId;

      // Reset state and clear active timer from storage
      timerStateRef.current = {
        sessionId: null,
        subject: currentSubj,
        topic: "",
        isRunning: false,
        accumulatedSeconds: 0,
        segmentStartTimestamp: null,
      };

      setIsRunning(false);
      setSeconds(0);
      setSessionId(null);
      localStorage.removeItem(TIMER_STORAGE_KEY);

      // Attempt to save to backend with exact final duration
      let backendSynced = false;
      if (sid) {
        try {
          await api.post(`/api/v1/sessions/${sid}/finish`, {
            notes,
            duration: finalDuration,
            elapsedSeconds: finalDuration,
          });
          backendSynced = true;
        } catch (e) {
          console.warn("Backend finish failed, queuing for offline sync:", e.message);
        }
      } else if (finalDuration > 0) {
        try {
          await api.post("/api/study/save", {
            subject: currentSubj,
            duration: finalDuration,
            notes,
          });
          backendSynced = true;
        } catch (e) {
          console.warn("Backend study save failed, queuing for offline sync:", e.message);
        }
      }

      // If backend was unreachable, queue to local storage pending sync
      if (!backendSynced && finalDuration > 0) {
        try {
          const raw = localStorage.getItem(PENDING_SESSIONS_KEY);
          const queue = raw ? JSON.parse(raw) : [];
          queue.push({
            sessionId: sid,
            subject: currentSubj,
            duration: finalDuration,
            notes,
            date: new Date().toISOString(),
          });
          localStorage.setItem(PENDING_SESSIONS_KEY, JSON.stringify(queue));
        } catch {
          // ignore
        }
      }

      // Update in-memory reactive store
      if (finalDuration > 0) {
        studySenseStore.addSession({
          subjectName: currentSubj,
          duration: finalDuration,
          date: new Date().toISOString().split("T")[0],
          notes,
        });
      }

      onSessionSaved?.();
    },
    [sessionId, subject, computeElapsedSeconds, onSessionSaved]
  );

  // 5. Reset Timer
  const resetTimer = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    timerStateRef.current = {
      sessionId: null,
      subject: "",
      topic: "",
      isRunning: false,
      accumulatedSeconds: 0,
      segmentStartTimestamp: null,
    };
    setIsRunning(false);
    setSeconds(0);
    setSessionId(null);
    localStorage.removeItem(TIMER_STORAGE_KEY);
  }, []);

  // 6. Subject Change handler
  const changeSubject = useCallback(
    async (newSubject) => {
      if (newSubject === subject) return;

      if ((sessionId || timerStateRef.current.sessionId) && timerStateRef.current.isRunning) {
        await stopTimer("Subject switch auto-saved");
      }

      setSubject(newSubject);
      timerStateRef.current.subject = newSubject;
      timerStateRef.current.accumulatedSeconds = 0;
      timerStateRef.current.segmentStartTimestamp = null;
      setSeconds(0);
      setSessionId(null);
      persistToStorage();
    },
    [subject, sessionId, stopTimer, persistToStorage]
  );

  return {
    seconds,
    isRunning,
    subject,
    setSubject,
    topic,
    setTopic,
    changeSubject,
    startTimer,
    pauseTimer,
    stopTimer,
    resetTimer,
    sessionId,
  };
}
