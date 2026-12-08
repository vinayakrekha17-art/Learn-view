import { useState, useEffect } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useSubscription } from "../context/SubscriptionContext";
import { useTheme } from "../context/ThemeContext";
import {
  LayoutDashboard,
  Target,
  BookOpen,
  CalendarDays,
  Timer,
  Library,
  Video,
  ClipboardCheck,
  Bot,
  ChartNoAxesCombined,
  Lightbulb,
  Flame,
  Settings,
  HelpCircle,
  LogOut,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Menu,
  X,
  Sun,
  Moon,
  Play,
  Sparkles,
  Crown,
} from "lucide-react";
import LearnViewLogo from "./LearnViewLogo";

const DASHBOARD_ITEM = {
  to: "/dashboard",
  label: "Dashboard",
  icon: LayoutDashboard,
};

const NAV_GROUPS = [
  {
    id: "study-management",
    name: "Study Management",
    items: [
      { to: "/goals", label: "Study Goals", icon: Target },
      { to: "/subjects", label: "My Subjects", icon: BookOpen },
      { to: "/planner", label: "Study Planner", icon: CalendarDays },
      { to: "/timer", label: "Study Sessions", icon: Timer },
    ],
  },
  {
    id: "learning-hub",
    name: "Learning Hub",
    items: [
      { to: "/notes", label: "AI Notes", icon: BookOpen },
      { to: "/videos", label: "Learning Videos", icon: Video },
      { to: "/quiz", label: "AI Practice Quiz", icon: ClipboardCheck },
      { to: "/chat", label: "AI Study Assistant", icon: Bot },
    ],
  },
  {
    id: "progress-insights",
    name: "Progress & Insights",
    items: [
      { to: "/analytics", label: "Study Analytics", icon: ChartNoAxesCombined },
      { to: "/next-action", label: "My Actions", icon: Lightbulb },
      { to: "/streaks", label: "Streaks & Habits", icon: Flame },
    ],
  },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const { subscription } = useSubscription();
  const { theme, toggle } = useTheme();
  const location = useLocation();

  const [collapsed, setCollapsed] = useState(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("studysense_sidebar_collapsed") === "true";
    }
    return false;
  });

  const [collapsedGroups, setCollapsedGroups] = useState(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("studysense_collapsed_groups");
        if (saved) return JSON.parse(saved);
      } catch {
        // default
      }
    }
    return {};
  });

  const [mobileOpen, setMobileOpen] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);

  useEffect(() => {
    localStorage.setItem("studysense_sidebar_collapsed", String(collapsed));
  }, [collapsed]);

  // Close mobile drawer on route transition
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const toggleGroup = (groupId) => {
    setCollapsedGroups((prev) => {
      const next = { ...prev, [groupId]: !prev[groupId] };
      try {
        localStorage.setItem("studysense_collapsed_groups", JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const isItemActive = (to) => {
    if (location.pathname === to) return true;
    if (to === "/resources" && location.pathname === "/notes") return true;
    if (to === "/next-action" && location.pathname === "/recommendations") return true;
    return false;
  };

  const groupHasActiveItem = (group) =>
    group.items.some((item) => isItemActive(item.to));

  // Derive current page title for breadcrumb
  const allNavItems = [DASHBOARD_ITEM, ...NAV_GROUPS.flatMap((g) => g.items)];
  const currentNav = allNavItems.find((item) => isItemActive(item.to));
  const pageTitle =
    currentNav?.label ||
    (location.pathname === "/dashboard"
      ? "Dashboard"
      : location.pathname === "/settings"
      ? "Settings"
      : location.pathname === "/billing" || location.pathname === "/subscription"
      ? "Subscription & Billing"
      : location.pathname === "/notes"
      ? "Learning Resources"
      : location.pathname === "/videos"
      ? "Learning Videos"
      : location.pathname === "/recommendations"
      ? "My Actions"
      : "Dashboard");

  useEffect(() => {
    document.title = pageTitle ? `${pageTitle} | LearnView` : "LearnView — Learn Smarter. Grow Faster.";
  }, [pageTitle]);

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0F172A] text-[#172033] dark:text-[#F8FAFC] flex flex-col md:flex-row transition-colors duration-200">
      {/* Mobile Drawer Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-xs md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* LEFT SIDEBAR */}
      <aside
        className={`fixed md:sticky top-0 left-0 z-50 h-screen bg-white dark:bg-[#1E293B] border-r border-[#E2E8F0] dark:border-[#334155] flex flex-col transition-all duration-300 ${
          collapsed ? "w-20" : "w-64"
        } ${
          mobileOpen ? "translate-x-0 w-64" : "-translate-x-full md:translate-x-0"
        }`}
      >
        {/* Brand Header */}
        <div className="h-16 flex items-center justify-between px-4 border-b border-[#E2E8F0] dark:border-[#334155]">
          <NavLink
            to="/dashboard"
            className="flex items-center gap-3 overflow-hidden text-[#172033] dark:text-white group"
            title="LearnView - Dashboard"
          >
            <LearnViewLogo
              size="sm"
              collapsed={collapsed}
              tagline="AI Learning Platform"
            />
          </NavLink>

          {/* Close for mobile */}
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white md:hidden"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-3">
          {/* DASHBOARD SECTION (Top-Level & Visually Separated) */}
          {collapsed ? (
            <div className="py-1">
              <NavLink
                to={DASHBOARD_ITEM.to}
                title={DASHBOARD_ITEM.label}
                className={`flex items-center justify-center p-2.5 rounded-xl transition ${
                  isItemActive(DASHBOARD_ITEM.to)
                    ? "bg-[#6366F1]/10 text-[#6366F1] dark:bg-[#6366F1]/20 dark:text-[#818CF8]"
                    : "text-slate-400 dark:text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#172033] dark:hover:text-white"
                }`}
              >
                <LayoutDashboard className="w-5 h-5 shrink-0" />
              </NavLink>
              <div className="my-2 mx-1 border-t border-[#E2E8F0] dark:border-[#334155]" />
            </div>
          ) : (
            <div className="space-y-1 pb-2 border-b border-[#E2E8F0] dark:border-[#334155]">
              <div className="px-3 pt-1 pb-1 text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 select-none">
                Dashboard
              </div>
              <NavLink
                to={DASHBOARD_ITEM.to}
                className={`group flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition ${
                  isItemActive(DASHBOARD_ITEM.to)
                    ? "bg-[#6366F1]/10 text-[#6366F1] dark:bg-[#6366F1]/20 dark:text-[#818CF8]"
                    : "text-[#64748B] dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#172033] dark:hover:text-white"
                }`}
              >
                <LayoutDashboard
                  className={`w-4 h-4 shrink-0 transition ${
                    isItemActive(DASHBOARD_ITEM.to)
                      ? "text-[#6366F1] dark:text-[#818CF8]"
                      : "text-slate-400 dark:text-slate-500 group-hover:text-slate-700 dark:group-hover:text-slate-300"
                  }`}
                />
                <span className="truncate">{DASHBOARD_ITEM.label}</span>
              </NavLink>
            </div>
          )}

          {/* THREE GROUPS */}
          {NAV_GROUPS.map((group, groupIdx) => {
            const isGroupCollapsed = collapsedGroups[group.id] && !groupHasActiveItem(group);

            if (collapsed) {
              return (
                <div key={group.id} className="py-1">
                  {groupIdx > 0 && (
                    <div className="my-2 mx-1 border-t border-[#E2E8F0] dark:border-[#334155]" />
                  )}
                  <div className="space-y-1">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const isActive = isItemActive(item.to);
                      return (
                        <NavLink
                          key={item.to}
                          to={item.to}
                          title={item.label}
                          className={`flex items-center justify-center p-2.5 rounded-xl transition ${
                            isActive
                              ? "bg-[#6366F1]/10 text-[#6366F1] dark:bg-[#6366F1]/20 dark:text-[#818CF8]"
                              : "text-slate-400 dark:text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#172033] dark:hover:text-white"
                          }`}
                        >
                          <Icon className="w-5 h-5 shrink-0" />
                        </NavLink>
                      );
                    })}
                  </div>
                </div>
              );
            }

            return (
              <div
                key={group.id}
                className={`space-y-1 ${
                  groupIdx > 0 ? "pt-2 border-t border-[#E2E8F0]/60 dark:border-[#334155]/60" : ""
                }`}
              >
                {/* Group Header */}
                <div className="flex items-center justify-between px-3 pt-1 pb-1 text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 select-none">
                  <span>{group.name}</span>
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.id)}
                    className="p-0.5 rounded text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                    title={
                      isGroupCollapsed
                        ? `Expand ${group.name}`
                        : `Collapse ${group.name}`
                    }
                    aria-label={`Toggle ${group.name}`}
                  >
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${
                        isGroupCollapsed ? "-rotate-90" : "rotate-0"
                      }`}
                    />
                  </button>
                </div>

                {/* Group Items */}
                {!isGroupCollapsed && (
                  <div className="space-y-0.5">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const isActive = isItemActive(item.to);
                      return (
                        <NavLink
                          key={item.to}
                          to={item.to}
                          className={`group flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition ${
                            isActive
                              ? "bg-[#6366F1]/10 text-[#6366F1] dark:bg-[#6366F1]/20 dark:text-[#818CF8]"
                              : "text-[#64748B] dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#172033] dark:hover:text-white"
                          }`}
                        >
                          <Icon
                            className={`w-4 h-4 shrink-0 transition ${
                              isActive
                                ? "text-[#6366F1] dark:text-[#818CF8]"
                                : "text-slate-400 dark:text-slate-500 group-hover:text-slate-700 dark:group-hover:text-slate-300"
                            }`}
                          />
                          <span className="truncate">{item.label}</span>
                        </NavLink>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Bottom Navigation & User Profile */}
        <div className="p-3 border-t border-[#E2E8F0] dark:border-[#334155] space-y-1">
          {/* Subscription & Billing */}
          <NavLink
            to="/billing"
            title={collapsed ? "Subscription & Billing" : undefined}
            className={`group flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition ${
              location.pathname === "/billing" || location.pathname === "/subscription"
                ? "bg-[#6366F1]/10 text-[#6366F1] dark:bg-[#6366F1]/20 dark:text-[#818CF8]"
                : "text-[#64748B] dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#172033] dark:hover:text-white"
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <Crown className="w-4 h-4 shrink-0 text-amber-500" />
              {!collapsed && <span className="truncate">Billing & Plan</span>}
            </div>
            {!collapsed && (
              <span className="px-1.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300">
                {subscription?.planId || "free"}
              </span>
            )}
          </NavLink>

          {/* Settings */}
          <NavLink
            to="/settings"
            title={collapsed ? "Settings" : undefined}
            className={`group flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition ${
              location.pathname === "/settings"
                ? "bg-[#6366F1]/10 text-[#6366F1] dark:bg-[#6366F1]/20 dark:text-[#818CF8]"
                : "text-[#64748B] dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#172033] dark:hover:text-white"
            }`}
          >
            <Settings className="w-4 h-4 shrink-0 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300" />
            {!collapsed && <span>Settings</span>}
          </NavLink>

          {/* Help & Support */}
          <button
            type="button"
            onClick={() => setShowHelpModal(true)}
            title={collapsed ? "Help & Support" : undefined}
            className="w-full group flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold text-[#64748B] dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <HelpCircle className="w-4 h-4 shrink-0 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300" />
            {!collapsed && <span>Help & Support</span>}
          </button>

          {/* Collapse Sidebar Toggle (Desktop Only) */}
          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            className="hidden md:flex w-full items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-[#64748B] dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <div className="flex items-center gap-3">
              {collapsed ? (
                <ChevronRight className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronLeft className="w-4 h-4 text-slate-400" />
              )}
              {!collapsed && <span>Collapse Sidebar</span>}
            </div>
            {!collapsed && (
              <span className="text-[10px] text-slate-400 font-mono">⌘B</span>
            )}
          </button>

          {/* User Info & Logout */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="w-8 h-8 rounded-full bg-[#243B80] text-white flex items-center justify-center text-xs font-bold shrink-0">
                {user?.name ? user.name.slice(0, 1).toUpperCase() : "U"}
              </div>
              {!collapsed && (
                <div className="flex flex-col min-w-0">
                  <span className="text-xs font-bold truncate text-[#172033] dark:text-white">
                    {user?.name || "Student"}
                  </span>
                  <span className="text-[10px] text-slate-400 truncate">
                    {user?.email || "student@learnview.ai"}
                  </span>
                </div>
              )}
            </div>

            {!collapsed && (
              <button
                type="button"
                onClick={logout}
                title="Log out"
                className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* TOPBAR */}
        <header className="h-16 sticky top-0 z-30 bg-white/90 dark:bg-[#1E293B]/90 backdrop-blur-md border-b border-[#E2E8F0] dark:border-[#334155] px-4 sm:px-6 flex items-center justify-between gap-4">
          {/* Left: Mobile Toggle & Breadcrumbs */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 md:hidden text-slate-600 dark:text-slate-300"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 text-xs sm:text-sm">
              <NavLink
                to="/dashboard"
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-medium hidden sm:inline transition"
              >
                LearnView
              </NavLink>
              <span className="text-slate-300 dark:text-slate-600 hidden sm:inline">
                /
              </span>
              <span className="font-bold text-[#172033] dark:text-white">
                {pageTitle}
              </span>
            </div>
          </div>

          {/* Right: Actions, Theme Switcher & Status */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Quick Timer Button */}
            <NavLink
              to="/timer"
              className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#6366F1]/10 text-[#6366F1] dark:bg-[#6366F1]/20 dark:text-[#818CF8] hover:bg-[#6366F1]/20 text-xs font-bold transition"
            >
              <Play className="w-3 h-3 fill-current" />
              <span>Start Timer</span>
            </NavLink>

            {/* Ask Tutor shortcut */}
            <NavLink
              to="/chat"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold transition"
            >
              <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
              <span>Ask Doubt</span>
            </NavLink>

            {/* Theme Toggle Button */}
            <button
              type="button"
              onClick={toggle}
              title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              className="p-2 rounded-xl border border-[#E2E8F0] dark:border-[#334155] bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
            >
              {theme === "dark" ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-slate-600" />
              )}
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
          <Outlet />
        </main>
      </div>

      {/* HELP & SUPPORT MODAL */}
      {showHelpModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl animate-fade-in">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <HelpCircle className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  LearnView Help & Quick Guide
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowHelpModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3.5 text-xs text-slate-600 dark:text-slate-300">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                <span className="font-bold text-slate-900 dark:text-white block mb-0.5">
                  ⏱️ Study Sessions & Timer
                </span>
                <p>
                  Start, pause, and resume your focus sessions. Even if you refresh or close your browser, your active timer is recovered from the server upon return.
                </p>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                <span className="font-bold text-slate-900 dark:text-white block mb-0.5">
                  📝 Topic-Based Quizzes & Weak-Topic Detection
                </span>
                <p>
                  Assess mastery in Java, DBMS, and Python. Scores below 60% automatically flag the topic for targeted revision and generate follow-up quizzes.
                </p>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                <span className="font-bold text-slate-900 dark:text-white block mb-0.5">
                  🤖 Grounded AI Tutor & Course RAG
                </span>
                <p>
                  Upload your course syllabus or lecture notes in PDF format. The tutor answers questions with direct document title and page number citations.
                </p>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                <span className="font-bold text-slate-900 dark:text-white block mb-0.5">
                  ⚡ 5-Priority Study Recommendations
                </span>
                <p>
                  LearnView provides explainable guidance: urgent tasks, weak-topic remediation, time-fitted micro-sessions, and before-and-after score comparisons.
                </p>
              </div>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setShowHelpModal(false)}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition"
              >
                Got It
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
