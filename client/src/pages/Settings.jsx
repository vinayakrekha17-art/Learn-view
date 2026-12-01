import { useState, useEffect } from "react";
import { useTheme } from "../context/ThemeContext";
import { useAuth } from "../context/AuthContext";
import studySenseStore from "../data/studySenseStore";
import { Settings as SettingsIcon, Sun, Moon, User, Shield, Download, RefreshCw, Lock } from "lucide-react";

export default function Settings() {
  const { theme, setTheme } = useTheme();
  const { user, updateProfile } = useAuth();

  const [name, setName] = useState(user?.name || "");
  const [semester, setSemester] = useState(user?.semester || "");
  const [institution, setInstitution] = useState(user?.institution || "");
  const [settings, setSettings] = useState(studySenseStore.getSettings());
  const [savedMessage, setSavedMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name || "");
      setSemester(user.semester || "");
      setInstitution(user.institution || "");
    }
  }, [user]);

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage("");
    setSavedMessage("");
    setSaving(true);

    try {
      if (updateProfile) {
        await updateProfile({
          name: name.trim(),
          semester: semester.trim(),
          institution: institution.trim(),
        });
      }

      // Sync with local store
      studySenseStore.updateStudent({
        name: name.trim(),
        email: user?.email || "",
        semester: semester.trim(),
        institution: institution.trim(),
      });

      setSavedMessage("Student profile updated successfully!");
      setTimeout(() => setSavedMessage(""), 3000);
    } catch (err) {
      console.error("Profile update failed:", err);
      setErrorMessage(err.response?.data?.error || "Failed to update profile. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleResetData = () => {
    if (window.confirm("Reset all study sessions and saved data to default baseline?")) {
      studySenseStore.resetToDefault();
      setSavedMessage("Store reset to default baseline!");
      setTimeout(() => setSavedMessage(""), 2500);
    }
  };

  const handleExportJSON = () => {
    const backup = {
      student: studySenseStore.getStudent(),
      subjects: studySenseStore.getSubjects(),
      sessions: studySenseStore.getSessions(),
      goals: studySenseStore.getGoals(),
      recommendations: studySenseStore.getRecommendations(),
      plannedActions: studySenseStore.getPlannedActions(),
      evaluations: studySenseStore.getEvaluations(),
      feedback: studySenseStore.getFeedback(),
      settings: studySenseStore.getSettings(),
      exportedAt: new Date().toISOString(),
    };

    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `StudySense_Dataset_Backup_${new Date().toISOString().split("T")[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8 animate-fade-in max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
              <SettingsIcon className="w-5 h-5" />
            </span>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Preferences & Configuration
            </span>
          </div>
          <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Settings & Profile
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Manage your student profile, appearance preferences, study thresholds, and data backups.
          </p>
        </div>
      </div>

      {savedMessage && (
        <div className="p-3.5 rounded-xl border border-teal-200 bg-teal-50 dark:border-teal-900/50 dark:bg-teal-950/40 text-xs text-teal-700 dark:text-teal-300 font-semibold">
          ✓ {savedMessage}
        </div>
      )}

      {/* Theme Appearance Selector */}
      <div className="rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-6 shadow-xs space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3">
          Appearance & Theme
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => setTheme("light")}
            className={`p-4 rounded-2xl border text-left transition flex items-center justify-between ${
              theme === "light"
                ? "border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/30 text-indigo-950 ring-1 ring-indigo-600"
                : "border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 text-slate-700 dark:text-slate-300 hover:border-slate-300"
            }`}
          >
            <div className="flex items-center gap-3">
              <span className="p-2 rounded-xl bg-amber-50 text-amber-600 border border-amber-200">
                <Sun className="w-5 h-5" />
              </span>
              <div>
                <span className="text-xs font-bold block text-slate-900 dark:text-white">
                  Light Theme
                </span>
                <span className="text-[11px] text-slate-500">
                  Clean #F8FAFC canvas with crisp contrast
                </span>
              </div>
            </div>
            {theme === "light" && <span className="text-xs font-bold text-indigo-600">Active</span>}
          </button>

          <button
            type="button"
            onClick={() => setTheme("dark")}
            className={`p-4 rounded-2xl border text-left transition flex items-center justify-between ${
              theme === "dark"
                ? "border-indigo-500 bg-indigo-950/40 text-white ring-1 ring-indigo-500"
                : "border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 text-slate-700 dark:text-slate-300 hover:border-slate-300"
            }`}
          >
            <div className="flex items-center gap-3">
              <span className="p-2 rounded-xl bg-slate-800 text-indigo-400 border border-slate-700">
                <Moon className="w-5 h-5" />
              </span>
              <div>
                <span className="text-xs font-bold block text-slate-900 dark:text-white">
                  Dark Theme
                </span>
                <span className="text-[11px] text-slate-500">
                  Midnight #0F172A slate for low-light focus
                </span>
              </div>
            </div>
            {theme === "dark" && <span className="text-xs font-bold text-indigo-400">Active</span>}
          </button>
        </div>
      </div>

      {/* Student Profile Form */}
      <form
        onSubmit={handleProfileSubmit}
        className="rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-6 shadow-xs space-y-5"
      >
        <div className="border-b border-slate-100 dark:border-slate-800 pb-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
              Student Profile Details
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Genuine authenticated account information and academic affiliations.
            </p>
          </div>
          <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 self-start sm:self-auto">
            Account: {user?.email || "Authenticated Student"}
          </span>
        </div>

        {errorMessage && (
          <div className="p-3.5 rounded-xl border border-red-200 bg-red-50 dark:border-red-900/50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300 font-semibold">
            ✕ {errorMessage}
          </div>
        )}

        {/* Read-Only Summary Card of Current Verified Information */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 text-xs">
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 block">
              Full Name
            </span>
            <span className="font-bold text-slate-900 dark:text-white truncate block">
              {user?.name || "Not provided"}
            </span>
          </div>

          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 block">
              Registered Email
            </span>
            <span className="font-bold text-slate-900 dark:text-white truncate block" title={user?.email}>
              {user?.email || "Not provided"}
            </span>
          </div>

          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 block">
              Semester / Program
            </span>
            <span className="font-bold text-slate-900 dark:text-white truncate block">
              {user?.semester || "Not provided"}
            </span>
          </div>

          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 block">
              Institution
            </span>
            <span className="font-bold text-slate-900 dark:text-white truncate block">
              {user?.institution || "Not provided"}
            </span>
          </div>
        </div>

        {/* Editable Form Inputs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Student Full Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Kiran Kumar"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Registered Email Address <span className="text-slate-400 font-normal">(Primary Login Account)</span>
            </label>
            <div className="relative">
              <input
                type="email"
                disabled
                value={user?.email || ""}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900/80 px-3.5 py-2.5 text-xs text-slate-600 dark:text-slate-400 cursor-not-allowed pr-8"
              />
              <Lock className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-3" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Current Semester / Program
            </label>
            <input
              type="text"
              value={semester}
              onChange={(e) => setSemester(e.target.value)}
              placeholder="e.g. 6th Semester (Computer Engineering) or Not provided"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Academic Institution
            </label>
            <input
              type="text"
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              placeholder="e.g. National Institute of Technology or Not provided"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-bold transition shadow-sm active:scale-95"
          >
            {saving ? "Saving Changes..." : "Save Profile Changes"}
          </button>
        </div>
      </form>

      {/* Data Management Actions */}
      <div className="rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-6 shadow-xs space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3">
          Data Management & Backup
        </h2>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold text-slate-900 dark:text-white block">
              Export Complete StudySense Dataset
            </span>
            <span className="text-[11px] text-slate-500">
              Download your complete empirical sessions, tasks, and analytics in JSON format.
            </span>
          </div>

          <button
            type="button"
            onClick={handleExportJSON}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 text-slate-700 dark:text-slate-300"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export JSON</span>
          </button>
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold text-red-600 block">
              Reset Application Cache
            </span>
            <span className="text-[11px] text-slate-500">
              Reset local storage to verified baseline curriculum data.
            </span>
          </div>

          <button
            type="button"
            onClick={handleResetData}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-red-200 dark:border-red-900/50 text-xs font-semibold text-red-600 hover:bg-red-50"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Reset Cache</span>
          </button>
        </div>
      </div>
    </div>
  );
}
