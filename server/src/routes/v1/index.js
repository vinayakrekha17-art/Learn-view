import { Router } from "express";
import authRoutes from "./auth.js";
import subjectsRoutes from "./subjects.js";
import topicsRoutes from "./topics.js";
import sessionsRoutes from "./sessions.js";
import tasksRoutes from "./tasks.js";
import quizzesRoutes from "./quizzes.js";
import quizAttemptsRoutes from "./quizAttempts.js";
import recommendationsRoutes from "./recommendations.js";
import resourcesRoutes from "./resources.js";
import documentsRoutes from "./documents.js";
import chatRoutes from "./chat.js";
import analyticsRoutes from "./analytics.js";
import goalsRoutes from "./goals.js";
import feedbackRoutes from "./feedback.js";
import dashboardRoutes from "../dashboard.js";

const v1Router = Router();

v1Router.use("/dashboard", dashboardRoutes);

v1Router.use("/auth", authRoutes);
v1Router.use("/subjects", subjectsRoutes);
v1Router.use("/topics", topicsRoutes);
v1Router.use("/sessions", sessionsRoutes);
v1Router.use("/tasks", tasksRoutes);
v1Router.use("/quizzes", quizzesRoutes);
v1Router.use("/quiz-attempts", quizAttemptsRoutes);
v1Router.use("/recommendations", recommendationsRoutes);
v1Router.use("/resources", resourcesRoutes);
v1Router.use("/documents", documentsRoutes);
v1Router.use("/chat", chatRoutes);
v1Router.use("/analytics", analyticsRoutes);
v1Router.use("/goals", goalsRoutes);
v1Router.use("/feedback", feedbackRoutes);

export default v1Router;
