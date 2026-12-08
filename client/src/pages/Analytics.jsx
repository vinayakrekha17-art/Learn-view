import { useState, useEffect } from "react";
import api from "../api/client";
import { computeAnalytics } from "../analytics/analyticsEngine";
import { generateInterpretations } from "../interpretation/interpretationLayer";
import SubjectPieChart from "../components/charts/SubjectPieChart";
import WeeklyBarChart from "../components/charts/WeeklyBarChart";
import SubjectAnalyticsCard from "../components/SubjectAnalyticsCard";
import ActionableAnalyticsCard from "../components/ActionableAnalyticsCard";
import { BarChart3, TrendingUp, Award, Clock, Flame, Calendar, AlertTriangle, CheckCircle, HelpCircle } from "lucide-react";

export default function Analytics() {
  const [analytics, setAnalytics] = useState(null);
  const [interpretations, setInterpretations] = useState([]);
  const [serverAnalytics, setServerAnalytics] = useState(null);
  const [quizStats, setQuizStats] = useState({
    attempts: [],
    totalAttempts: 0,
    totalQuestions: 0,
    totalCorrect: 0,
    accuracy: 0,
    subjectBreakdown: [],
  });

  const loadData = async () => {
    try {
      const [subjectsRes, sessionsRes, quizRes, serverAnalyticsRes, goalsRes] = await Promise.allSettled([
        api.get("/api/subjects"),
        api.get("/api/study/history", { params: { limit: 1000 } }),
        api.get("/api/quiz/attempts"),
        api.get("/api/v1/analytics"),
        api.get("/api/v1/goals"),
      ]);

      let subjects = [];
      if (subjectsRes.status === "fulfilled" && Array.isArray(subjectsRes.value.data)) {
        subjects = subjectsRes.value.data.map((s) => ({
          id: s._id || s.id,
          name: s.name,
          color: s.color || "#6366f1",
          weeklyTarget:
            s.weeklyTarget != null && Number(s.weeklyTarget) > 0
              ? Number(s.weeklyTarget)
              : s.targetDailyMinutes
              ? Math.max(1, Math.round((Number(s.targetDailyMinutes) * 7) / 60))
              : 5,
        }));
      }

      let sessions = [];
      if (sessionsRes.status === "fulfilled" && Array.isArray(sessionsRes.value.data)) {
        sessions = sessionsRes.value.data
          .filter(
            (sess) =>
              sess.status !== "abandoned" &&
              sess.status !== "active" &&
              sess.status !== "paused"
          )
          .map((sess) => ({
            id: sess._id || sess.id,
            subjectName: sess.subject,
            duration: Number(sess.activeDurationSeconds || sess.duration) || 0,
            status: sess.status || "completed",
            date: sess.date || sess.createdAt,
          }));
      }

      let serverAnalyticPayload = null;
      if (serverAnalyticsRes.status === "fulfilled") {
        serverAnalyticPayload = serverAnalyticsRes.value.data;
        setServerAnalytics(serverAnalyticPayload);
      }

      // Quiz analytics
      if (quizRes.status === "fulfilled" && Array.isArray(quizRes.value.data?.attempts)) {
        const atts = quizRes.value.data.attempts;
        const totalQ = atts.reduce((sum, a) => sum + (a.total || 0), 0);
        const totalC = atts.reduce((sum, a) => sum + (a.correct || 0), 0);
        const acc = totalQ > 0 ? Math.round((totalC / totalQ) * 100) : 0;

        const bySubject = {};
        atts.forEach((a) => {
          const sub = a.subject || "General";
          if (!bySubject[sub]) bySubject[sub] = { subject: sub, attempts: 0, total: 0, correct: 0 };
          bySubject[sub].attempts += 1;
          bySubject[sub].total += a.total || 0;
          bySubject[sub].correct += a.correct || 0;
        });

        const subjectBreakdown = Object.values(bySubject).map((s) => ({
          subject: s.subject,
          attempts: s.attempts,
          accuracy: s.total > 0 ? Math.round((s.correct / s.total) * 100) : 0,
        }));

        setQuizStats({
          attempts: atts,
          totalAttempts: atts.length,
          totalQuestions: totalQ,
          totalCorrect: totalC,
          accuracy: acc,
          subjectBreakdown,
        });
      }

      const goalFromApi =
        goalsRes.status === "fulfilled" && goalsRes.value.data?.goal
          ? goalsRes.value.data.goal
          : null;

      const userSettings = {
        weeklyGoalHours:
          goalFromApi?.weeklyTargetHours ??
          serverAnalyticPayload?.accomplishments?.weeklyTargetHours ??
          0,
        dailyGoalHours:
          goalFromApi?.dailyTargetMinutes
            ? Number((goalFromApi.dailyTargetMinutes / 60).toFixed(1))
            : 4,
      };

      const calculated = computeAnalytics(sessions, subjects, [], userSettings);
      setAnalytics(calculated);
      setInterpretations(generateInterpretations(calculated));
    } catch (err) {
      console.error("Failed to load analytics data:", err);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  if (!analytics) {
    return (
      <div className="p-12 text-center text-xs text-slate-400">
        Loading LearnView Analytics…
      </div>
    );
  }

  // Chart datasets
  const pieData = analytics.subjects.map((sub) => ({
    subject: sub.name,
    color: sub.color,
    duration: sub.totalSeconds,
    percentage: sub.pctOfTotalStudyTime,
  }));

  const barData = analytics.weekly.dailyDistribution.map((d) => ({
    day: d.day,
    duration: d.seconds,
  }));

  const weakTopics = serverAnalytics?.needsImprovement?.weakTopics || [];

  return (
    <div className="space-y-8 animate-fade-in max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
              <BarChart3 className="w-5 h-5" />
            </span>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Measured Learning Analytics
            </span>
          </div>
          <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Study Analytics & Mastery Trends
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Multi-dimensional analysis of measured focus duration, subject balance, quiz accuracy, and retention consistency.
          </p>
        </div>
      </div>

      {/* 4 KPI Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Total Weekly Study
            </span>
            <Clock className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="mt-3 text-3xl font-extrabold text-slate-900 dark:text-white">
            {analytics.weekly.formattedTotal}
          </div>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Goal: {analytics.weekly.goalHours}h ({analytics.weekly.progressPct}% achieved)
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Habit Streak
            </span>
            <Flame className="w-4 h-4 text-orange-500" />
          </div>
          <div className="mt-3 text-3xl font-extrabold text-amber-500">
            {analytics.today.currentStreak}{" "}
            <span className="text-xs font-normal text-slate-400">Days</span>
          </div>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Best streak: {analytics.today.bestStreak} consecutive days
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Week-Over-Week
            </span>
            <TrendingUp className="w-4 h-4 text-teal-600" />
          </div>
          <div className="mt-3 text-3xl font-extrabold text-indigo-600 dark:text-indigo-400">
            {analytics.weekly.isIncreasing && Number(analytics.weekly.weekDiffHours) > 0
              ? `+${analytics.weekly.weekDiffHours}h`
              : `${analytics.weekly.weekDiffHours}h`}
          </div>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Vs {analytics.weekly.prevWeekTotalHours}h previous week (
            {analytics.weekly.weekPercentChange !== null
              ? `${analytics.weekly.weekPercentChange > 0 ? "+" : ""}${analytics.weekly.weekPercentChange}%`
              : "N/A"}
            )
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Active Consistency
            </span>
            <Calendar className="w-4 h-4 text-teal-600" />
          </div>
          <div className="mt-3 text-3xl font-extrabold text-teal-600 dark:text-teal-400">
            {analytics.weekly.activeDaysThisWeek} / 7{" "}
            <span className="text-xs font-normal text-slate-400">Days</span>
          </div>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            {analytics.weekly.activeDaysThisWeek === 0
              ? "No study days recorded this week"
              : analytics.weekly.activeDaysThisWeek >= 5
              ? "Consistent spaced habit"
              : "Clustered/irregular sessions"}
          </p>
        </div>
      </div>

      {/* Visual Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Subject Distribution */}
        <div className="rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-6 shadow-xs">
          <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
              Subject Study Distribution
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Percentage share of total weekly focus time by course
            </p>
          </div>
          <div className="mt-4 h-64">
            <SubjectPieChart data={pieData} />
          </div>
        </div>

        {/* Weekly Trend Bar Chart */}
        <div className="rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-6 shadow-xs">
          <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
              Daily Study Trend (Hours)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Distribution of hours across Monday through Sunday
            </p>
          </div>
          <div className="mt-4 h-64">
            <WeeklyBarChart data={barData} />
          </div>
        </div>
      </div>

      {/* Subject-Wise Progress Section */}
      <SubjectAnalyticsCard subjects={analytics.subjects} />

      {/* Quiz Performance Card */}
      <div className="rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
                <CheckCircle className="w-4 h-4" />
              </span>
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                Assessment Analytics
              </span>
            </div>
            <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
              Quiz Performance & Topic Accuracy
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Empirical assessment metrics calculated from completed AI practice quizzes.
            </p>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 self-start sm:self-auto">
            {quizStats.totalAttempts} {quizStats.totalAttempts === 1 ? "Attempt" : "Attempts"} Total
          </span>
        </div>

        {quizStats.totalAttempts === 0 ? (
          <div className="p-8 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30">
            <HelpCircle className="w-8 h-8 text-slate-400 mx-auto mb-2" />
            <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300">No quiz records found</h4>
            <p className="text-[11px] text-slate-500 mt-1 max-w-sm mx-auto">
              Take an assessment in the AI Practice Quiz module to generate empirical mastery scores and accuracy trends here.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">Total Quizzes</span>
                <span className="text-2xl font-black text-slate-900 dark:text-white mt-1 block">{quizStats.totalAttempts}</span>
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800">
                <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 block">Questions Evaluated</span>
                <span className="text-2xl font-black text-indigo-600 dark:text-indigo-400 mt-1 block">{quizStats.totalQuestions}</span>
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800">
                <span className="text-[11px] font-semibold text-teal-600 dark:text-teal-400 block">Overall Accuracy</span>
                <span className="text-2xl font-black text-teal-600 dark:text-teal-400 mt-1 block">{quizStats.accuracy}%</span>
              </div>
            </div>

            {quizStats.subjectBreakdown.length > 0 && (
              <div className="overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-900/80 text-slate-500 uppercase font-bold border-b border-slate-200/80 dark:border-slate-800">
                    <tr>
                      <th className="py-2.5 px-3">Subject</th>
                      <th className="py-2.5 px-3">Quiz Attempts</th>
                      <th className="py-2.5 px-3 text-right">Accuracy Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-slate-700 dark:text-slate-300">
                    {quizStats.subjectBreakdown.map((sb, idx) => (
                      <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">{sb.subject}</td>
                        <td className="py-2.5 px-3 font-mono">{sb.attempts}</td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold">
                          <span className={sb.accuracy >= 70 ? "text-teal-600 dark:text-teal-400" : sb.accuracy >= 50 ? "text-amber-600 dark:text-amber-400" : "text-rose-600 dark:text-rose-400"}>
                            {sb.accuracy}%
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Weak Topics Callout */}
      {weakTopics.length > 0 && (
        <div className="rounded-3xl border border-red-200 dark:border-red-900/50 bg-red-50/40 dark:bg-red-950/20 p-6 shadow-xs">
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400" />
            <h3 className="text-sm font-bold uppercase tracking-wider text-red-900 dark:text-red-200">
              Topics Needing Immediate Revision (&lt;60% Accuracy)
            </h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {weakTopics.map((wt, idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-red-200/80 dark:border-red-900/50 text-xs"
              >
                <div className="flex items-center justify-between font-bold text-slate-900 dark:text-white">
                  <span>{wt.topicName || wt.topic}</span>
                  <span className="text-red-600">
                    {(wt.latestAccuracy ?? wt.measuredAccuracy ?? 0).toFixed(1)}%
                  </span>
                </div>
                <p className="mt-1 text-slate-600 dark:text-slate-300">{wt.reason}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Planned vs Recorded Study Time Card */}
      {serverAnalytics?.accomplishments?.plannedVsRecorded && (
        <div className="rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-6 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                Planned vs Recorded Focus Time
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Comparing scheduled task durations against measured wall-clock focus
              </p>
            </div>
            <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
              Accountability Ratio
            </span>
          </div>

          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 space-y-2 text-xs">
              <span className="font-bold text-slate-800 dark:text-slate-200 block text-xs">
                Today's Effort
              </span>
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>Planned Time:</span>
                <strong className="text-slate-900 dark:text-white">
                  {serverAnalytics.accomplishments.plannedVsRecorded.todayPlannedMinutes || 0} mins
                </strong>
              </div>
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>Actual Recorded Time:</span>
                <strong className="text-indigo-600 dark:text-indigo-400">
                  {serverAnalytics.accomplishments.plannedVsRecorded.todayRecordedMinutes || 0} mins
                </strong>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 space-y-2 text-xs">
              <span className="font-bold text-slate-800 dark:text-slate-200 block text-xs">
                This Week's Effort
              </span>
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>Planned Time:</span>
                <strong className="text-slate-900 dark:text-white">
                  {serverAnalytics.accomplishments.plannedVsRecorded.weeklyPlannedMinutes || 0} mins
                </strong>
              </div>
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>Actual Recorded Time:</span>
                <strong className="text-teal-600 dark:text-teal-400">
                  {serverAnalytics.accomplishments.plannedVsRecorded.weeklyRecordedMinutes || 0} mins
                </strong>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Topic-wise Accuracy Breakdown */}
      {serverAnalytics?.topicAccuracy && serverAnalytics.topicAccuracy.length > 0 && (
        <div className="rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-6 shadow-xs">
          <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
              Topic-Wise Quiz Accuracy & Retention
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Measured from verified assessments (60% threshold benchmark)
            </p>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 dark:border-slate-800 text-slate-400 uppercase font-semibold">
                <tr>
                  <th className="py-2.5 px-3">Subject</th>
                  <th className="py-2.5 px-3">Topic</th>
                  <th className="py-2.5 px-3">Total Questions</th>
                  <th className="py-2.5 px-3">Attempts</th>
                  <th className="py-2.5 px-3 text-right">Accuracy</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-slate-700 dark:text-slate-300">
                {serverAnalytics.topicAccuracy.map((t, idx) => (
                  <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">{t.subject}</td>
                    <td className="py-2.5 px-3">{t.topic}</td>
                    <td className="py-2.5 px-3 font-mono">{t.totalQuestions}</td>
                    <td className="py-2.5 px-3 font-mono">{t.attempts}</td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold">
                      <span className={t.accuracy >= 70 ? "text-teal-600" : t.accuracy >= 60 ? "text-amber-600" : "text-red-600"}>
                        {t.accuracy}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Dedicated Action Effectiveness Report (Critical Feature) */}
      <div className="rounded-3xl border-2 border-indigo-200/90 dark:border-indigo-900/50 bg-white dark:bg-[#1E293B] p-6 shadow-sm space-y-6">
        <div className="border-b border-slate-100 dark:border-slate-800 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
                <TrendingUp className="w-4 h-4" />
              </span>
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                Outcome Validation
              </span>
            </div>
            <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
              Action Effectiveness Report
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Did the recommendations actually help the student improve? Tracking before-and-after accuracy across recommended topics.
            </p>
          </div>
          <span className="rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300 self-start sm:self-auto">
            {serverAnalytics?.actionEffectiveness?.effectivenessRate ?? 0}% Completion Rate
          </span>
        </div>

        {/* 4 Recommendation Lifecycle KPI Tiles */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">
              Generated
            </span>
            <span className="text-2xl font-black text-slate-900 dark:text-white mt-1 block">
              {serverAnalytics?.actionEffectiveness?.recommendationsGenerated ?? 0}
            </span>
            <span className="text-[10px] text-slate-400">Total guidance tips</span>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800">
            <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 block">
              Accepted
            </span>
            <span className="text-2xl font-black text-indigo-600 dark:text-indigo-400 mt-1 block">
              {serverAnalytics?.actionEffectiveness?.recommendationsAccepted ?? 0}
            </span>
            <span className="text-[10px] text-slate-400">Added to plan</span>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800">
            <span className="text-[11px] font-semibold text-teal-600 dark:text-teal-400 block">
              Completed
            </span>
            <span className="text-2xl font-black text-teal-600 dark:text-teal-400 mt-1 block">
              {serverAnalytics?.actionEffectiveness?.recommendationsCompleted ?? 0}
            </span>
            <span className="text-[10px] text-slate-400">Revision finished</span>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800">
            <span className="text-[11px] font-semibold text-slate-400 block">
              Dismissed
            </span>
            <span className="text-2xl font-black text-slate-500 mt-1 block">
              {serverAnalytics?.actionEffectiveness?.recommendationsDismissed ?? 0}
            </span>
            <span className="text-[10px] text-slate-400">Skipped/declined</span>
          </div>
        </div>

        {/* Visual Summary Table: Subject | Topic | Pre-Score | Post-Score | Delta | Status */}
        <div className="overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-slate-800">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-900/80 text-slate-500 uppercase font-bold border-b border-slate-200/80 dark:border-slate-800">
              <tr>
                <th className="py-3 px-4">Subject</th>
                <th className="py-3 px-4">Topic</th>
                <th className="py-3 px-4 text-center">Pre-Score (Baseline)</th>
                <th className="py-3 px-4 text-center">Post-Score (Follow-Up)</th>
                <th className="py-3 px-4 text-center">Measured Delta</th>
                <th className="py-3 px-4 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-slate-700 dark:text-slate-300">
              {(serverAnalytics?.actionEffectiveness?.summaryTable?.length > 0) ? (
                serverAnalytics.actionEffectiveness.summaryTable.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">{row.subject}</td>
                    <td className="py-3 px-4">{row.topic}</td>
                    <td className="py-3 px-4 text-center font-mono font-medium">{row.preScore}%</td>
                    <td className="py-3 px-4 text-center font-mono font-bold text-indigo-600 dark:text-indigo-400">{row.postScore}%</td>
                    <td className="py-3 px-4 text-center font-mono font-extrabold">
                      <span className={row.delta > 0 ? "text-teal-600 dark:text-teal-400" : row.delta === 0 ? "text-slate-500" : "text-red-500"}>
                        {row.delta > 0 ? `+${row.delta}%` : `${row.delta}%`}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                        row.status === "Improved"
                          ? "bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300 border border-teal-200 dark:border-teal-800"
                          : row.status === "Consistent"
                          ? "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                          : "bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300 border border-red-200 dark:border-red-800"
                      }`}>
                        {row.status}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-xs text-slate-400 italic">
                    Take a practice quiz on a weak topic, complete your recommended study session, and take a follow-up assessment to view your empirical progress delta here.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Before-and-After Follow-Up Comparison Cards */}
      {serverAnalytics?.comparisons && serverAnalytics.comparisons.length > 0 && (
        <div className="rounded-3xl border border-indigo-200/80 dark:border-indigo-900/50 bg-gradient-to-br from-indigo-50/30 to-white dark:from-indigo-950/20 dark:to-[#1E293B] p-6 shadow-xs">
          <div className="border-b border-indigo-100 dark:border-slate-800 pb-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-indigo-900 dark:text-indigo-200 flex items-center gap-2">
              <Award className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>Before-and-After Quiz Progress Deltas</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Documenting empirical score changes across baseline and follow-up attempts
            </p>
          </div>

          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            {serverAnalytics.comparisons.map((c, idx) => (
              <div key={idx} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900 dark:text-white text-sm">{c.topic}</span>
                  <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${c.improved ? "bg-teal-50 text-teal-700 dark:bg-teal-950/50 dark:text-teal-400" : "bg-slate-100 text-slate-600"}`}>
                    {c.deltaPercentagePoints >= 0 ? `+${c.deltaPercentagePoints}%` : `${c.deltaPercentagePoints}%`}
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-[11px]">
                  <span>Baseline: {c.baselineAttempt?.accuracy}%</span>
                  <span>Follow-Up: {c.followUpAttempt?.accuracy}%</span>
                </div>
                <p className="text-slate-600 dark:text-slate-400 text-[11px] leading-relaxed pt-1 border-t border-slate-100 dark:border-slate-800">
                  {c.explanation}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Actionable Learning Analytics Engine Card */}
      <ActionableAnalyticsCard interpretations={interpretations} />
    </div>
  );
}
