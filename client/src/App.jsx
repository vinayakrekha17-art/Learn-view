import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import Layout from "./components/Layout";
import ProtectedRoute from "./components/ProtectedRoute";
import RootRedirect from "./components/RootRedirect";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import Dashboard from "./pages/Dashboard";
import Chat from "./pages/Chat";
import Quiz from "./pages/Quiz";
import Notes from "./pages/Notes";
import Videos from "./pages/Videos";
import StudyTimer from "./pages/StudyTimer";
import Analytics from "./pages/Analytics";
import Recommendations from "./pages/Recommendations";
import Goals from "./pages/Goals";
import Subjects from "./pages/Subjects";
import Settings from "./pages/Settings";
import Planner from "./pages/Planner";
import NextAction from "./pages/NextAction";
import Streaks from "./pages/Streaks";

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route
              element={
                <ProtectedRoute>
                  <Layout />
                </ProtectedRoute>
              }
            >
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/subjects" element={<Subjects />} />
              <Route path="/planner" element={<Planner />} />
              <Route path="/timer" element={<StudyTimer />} />
              <Route path="/quiz" element={<Quiz />} />
              <Route path="/chat" element={<Chat />} />
              <Route path="/next-action" element={<NextAction />} />
              <Route path="/recommendations" element={<Recommendations />} />
              <Route path="/resources" element={<Navigate to="/notes" replace />} />
              <Route path="/notes" element={<Notes />} />
              <Route path="/analytics" element={<Analytics />} />
              <Route path="/goals" element={<Goals />} />
              <Route path="/streaks" element={<Streaks />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="/videos" element={<Videos />} />
            </Route>
            <Route path="/" element={<RootRedirect />} />
            <Route path="*" element={<RootRedirect />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
