import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";

// Versioned API v1 Router
import v1Router from "./routes/v1/index.js";

// Legacy / Direct routes for full backward compatibility
import authRoutes from "./routes/auth.js";
import chatRoutes from "./routes/chat.js";
import quizRoutes from "./routes/quiz.js";
import notesRoutes from "./routes/notes.js";
import videosRoutes from "./routes/videos.js";
import analyticsRoutes from "./routes/analytics.js";
import suggestRoutes from "./routes/suggest.js";
import studyRoutes from "./routes/study.js";
import subjectsRoutes from "./routes/subjects.js";
import dashboardRoutes from "./routes/dashboard.js";
import reportRoutes from "./routes/reports.js";
import ragRoutes from "./routes/rag.js";
import ragStudioRoutes from "./routes/ragStudio.js";
import advancedRoutes from "./routes/advanced.js";
import subscriptionRoutes from "./routes/subscriptions.js";

// Core seeding script
import { seedStudySenseCoreData } from "./lib/seedStudySenseData.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "..", ".env") });
console.log(`AI_PROVIDER=${process.env.AI_PROVIDER || "openai"}`);

const app = express();
const PORT = process.env.PORT || 5000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || "http://localhost:5173";

app.use(
  cors({
    origin: CLIENT_ORIGIN,
    credentials: true,
  })
);
app.use(
  express.json({
    limit: "25mb",
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  })
);
app.use(express.urlencoded({ extended: true, limit: "25mb" }));

// Health check endpoint
app.get("/api/health", (_req, res) => {
  const mongo = mongoose.connection.readyState;
  res.json({
    ok: true,
    mongo:
      mongo === 1 ? "connected" : process.env.MONGODB_URI?.trim() ? "not_ready" : "missing_uri",
    version: "v1",
    service: "StudySense AI Assistant API",
  });
});

// Mount /api/v1 (REST API specifications)
app.use("/api/v1", v1Router);

// Mount /api/... (Legacy routes for backward compatibility)
app.use("/api/auth", authRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/quiz", quizRoutes);
app.use("/api/notes", notesRoutes);
app.use("/api/videos", videosRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/suggest", suggestRoutes);
app.use("/api/study", studyRoutes);
app.use("/api/subjects", subjectsRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/rag", ragRoutes);
app.use("/api/rag-studio", ragStudioRoutes);
app.use("/api/advanced", advancedRoutes);
app.use("/api/subscriptions", subscriptionRoutes);
app.use("/api/v1/subscriptions", subscriptionRoutes);

async function main() {
  const mongoUri = process.env.MONGODB_URI?.trim();
  if (!mongoUri) {
    console.warn(
      "MONGODB_URI not set — database features disabled. Please configure MONGODB_URI in server/.env."
    );
  } else {
    try {
      await mongoose.connect(mongoUri);
      console.log("MongoDB connected successfully");
      // Seed core curriculum topics, verified questions, and approved resources
      await seedStudySenseCoreData().catch(err => {
        console.warn("Seeding warning (non-fatal):", err.message);
      });
    } catch (err) {
      console.warn("MongoDB connection warning:", err.message);
    }
  }

  app.listen(PORT, () => {
    console.log(`StudySense API listening on http://localhost:${PORT}`);
  });
}

main().catch((err) => {
  console.error("Startup error:", err);
  process.exit(1);
});
