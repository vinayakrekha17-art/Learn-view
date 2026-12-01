import React, { useState, useEffect } from "react";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import studySenseStore from "../data/studySenseStore";
import { computeAnalytics } from "../analytics/analyticsEngine";

export default function Reports() {
  const [analytics, setAnalytics] = useState(null);
  const [recommendations, setRecommendations] = useState([]);
  const [feedback, setFeedback] = useState([]);
  const [student, setStudent] = useState(studySenseStore.getStudent());

  const loadData = () => {
    const rawSessions = studySenseStore.getSessions();
    const rawSubjects = studySenseStore.getSubjects();
    const rawGoals = studySenseStore.getGoals();
    const rawSettings = studySenseStore.getSettings();

    setAnalytics(computeAnalytics(rawSessions, rawSubjects, rawGoals, rawSettings));
    setRecommendations(studySenseStore.getRecommendations());
    setFeedback(studySenseStore.getFeedback());
    setStudent(studySenseStore.getStudent());
  };

  useEffect(() => {
    loadData();
    const unsub = studySenseStore.subscribe(loadData);
    return unsub;
  }, []);

  if (!analytics) return <div className="p-8 text-center text-slate-400">Loading Reports...</div>;

  const exportExcel = () => {
    const rows = [
      ["Learn Weave Learning Analytics & Decision Report"],
      [`Student: ${student.name}`, `Institution: ${student.institution || "NIT"}`],
      [`Generated: ${new Date().toLocaleString()}`],
      [],
      ["--- WEEKLY STUDY SUMMARY ---"],
      ["Metric", "Value"],
      ["Total Study Hours", `${analytics.weekly.totalHours}h`],
      ["Weekly Goal", `${analytics.weekly.goalHours}h`],
      ["Goal Completion", `${analytics.weekly.progressPct}%`],
      ["Active Study Days", `${analytics.weekly.activeDaysThisWeek} / 7 days`],
      ["Previous Week Hours", `${analytics.weekly.prevWeekTotalHours}h`],
      ["Week-over-Week Change", `${analytics.weekly.weekDiffHours}h (${analytics.weekly.weekPercentChange}%)`],
      [],
      ["--- SUBJECT-WISE PERFORMANCE ---"],
      ["Subject", "Studied Hours", "Weekly Target", "Completion %", "Sessions", "Status"],
      ...analytics.subjects.map((s) => [
        s.name,
        s.studiedHours,
        s.targetHours,
        `${s.targetCompletionPct}%`,
        s.sessionsCount,
        s.status
      ]),
      [],
      ["--- STUDY RECOMMENDATIONS AUDIT ---"],
      ["Subject", "Recommendation", "Reason", "Status", "Rule Triggered"],
      ...recommendations.map((r) => [
        r.subjectName,
        r.recommendation,
        r.reason,
        r.status,
        r.ruleName || "Rule Engine"
      ])
    ];

    const ws = XLSX.utils.aoa_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "StudySense Report");
    XLSX.writeFile(wb, `StudySense_Report_${new Date().toISOString().split("T")[0]}.xlsx`);
  };

  const exportPDF = () => {
    const doc = new jsPDF();
    let y = 18;

    doc.setFontSize(16);
    doc.text("Learn Weave - Actionable Learning Analytics Report", 14, y);
    y += 8;

    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(`Student: ${student.name} | Date: ${new Date().toLocaleDateString()}`, 14, y);
    y += 10;

    doc.setFontSize(12);
    doc.setTextColor(0);
    doc.text("1. Weekly Study Summary", 14, y);
    y += 7;

    doc.setFontSize(10);
    doc.text(`- Total Study Time: ${analytics.weekly.formattedTotal} (Goal: ${analytics.weekly.goalHours}h)`, 16, y);
    y += 6;
    doc.text(`- Goal Completion: ${analytics.weekly.progressPct}% | Active Days: ${analytics.weekly.activeDaysThisWeek}/7`, 16, y);
    y += 6;
    doc.text(`- Comparison with Previous Week: ${analytics.weekly.weekDiffHours}h (${analytics.weekly.weekPercentChange}%)`, 16, y);
    y += 10;

    doc.setFontSize(12);
    doc.text("2. Subject-Wise Analytics", 14, y);
    y += 7;

    doc.setFontSize(9);
    analytics.subjects.forEach((s) => {
      doc.text(
        `* ${s.name}: ${s.studiedHours}h / ${s.targetHours}h (${s.targetCompletionPct}%) - Status: ${s.status}`,
        16,
        y
      );
      y += 6;
    });

    y += 6;
    doc.setFontSize(12);
    doc.text("3. Actionable Recommendations Audit", 14, y);
    y += 7;

    doc.setFontSize(9);
    recommendations.slice(0, 5).forEach((r) => {
      doc.text(`[${r.status.toUpperCase()}] ${r.subjectName}: ${r.recommendation}`, 16, y);
      y += 5;
      doc.setTextColor(100);
      doc.text(`  Reason: ${r.reason}`, 16, y);
      doc.setTextColor(0);
      y += 6;
    });

    doc.save(`LearnWeave_Report_${new Date().toISOString().split("T")[0]}.pdf`);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-indigo-400">
            Study Analytics Reports
          </span>
          <h1 className="text-3xl font-extrabold tracking-tight text-white">
            Performance & Recommendation Reports 📋
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Audit study hours, subject allocation balance, and recommendation adoption history.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={exportExcel}
            className="flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/20"
          >
            <span>📊</span> Export Excel (.xlsx)
          </button>
          <button
            type="button"
            onClick={exportPDF}
            className="flex items-center gap-1.5 rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-4 py-2 text-xs font-bold text-indigo-300 transition hover:bg-indigo-500/20"
          >
            <span>📄</span> Export PDF (.pdf)
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-5">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Current Week Progress
          </span>
          <div className="mt-1 text-2xl font-black text-white">{analytics.weekly.totalHours}h / {analytics.weekly.goalHours}h</div>
          <p className="mt-1 text-xs text-slate-400">{analytics.weekly.progressPct}% achieved</p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-5">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Recommendations Generated
          </span>
          <div className="mt-1 text-2xl font-black text-indigo-400">{recommendations.length}</div>
          <p className="mt-1 text-xs text-slate-400">
            {recommendations.filter((r) => r.status === "completed").length} completed · {recommendations.filter((r) => r.status === "accepted").length} in progress
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-5">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Student Feedback Submissions
          </span>
          <div className="mt-1 text-2xl font-black text-emerald-400">{feedback.length}</div>
          <p className="mt-1 text-xs text-slate-400">Logged student feedback</p>
        </div>
      </div>

      {/* Detailed Table: Subject Performance Breakdown */}
      <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-6 shadow-xl backdrop-blur-md">
        <h2 className="text-lg font-bold text-white mb-4">Subject Performance Summary</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="border-b border-white/10 text-slate-400 uppercase font-semibold">
              <tr>
                <th className="py-2.5 px-3">Subject</th>
                <th className="py-2.5 px-3">Studied</th>
                <th className="py-2.5 px-3">Target</th>
                <th className="py-2.5 px-3">Progress</th>
                <th className="py-2.5 px-3">Sessions</th>
                <th className="py-2.5 px-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {analytics.subjects.map((s) => (
                <tr key={s.id} className="hover:bg-white/[0.02]">
                  <td className="py-3 px-3 font-semibold text-white">{s.name}</td>
                  <td className="py-3 px-3">{s.studiedHours}h</td>
                  <td className="py-3 px-3">{s.targetHours}h</td>
                  <td className="py-3 px-3">{s.targetCompletionPct}%</td>
                  <td className="py-3 px-3">{s.sessionsCount} sessions</td>
                  <td className="py-3 px-3">
                    <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-semibold">
                      {s.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recommendation History Audit */}
      <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-6 shadow-xl backdrop-blur-md">
        <h2 className="text-lg font-bold text-white mb-4">Study Recommendations Audit Trail</h2>
        <div className="space-y-3">
          {recommendations.length === 0 ? (
            <p className="text-xs text-slate-400">No recommendations recorded yet.</p>
          ) : (
            recommendations.map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/5 bg-white/[0.02] p-4 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-white">{r.subjectName}</span>
                    <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] text-slate-400 capitalize">
                      {r.status}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-200">{r.recommendation}</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">Reason: {r.reason}</p>
                </div>
                <div className="text-right text-[11px] text-slate-500">
                  {new Date(r.createdAt).toLocaleDateString()}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
