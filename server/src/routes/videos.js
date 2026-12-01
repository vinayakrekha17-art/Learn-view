import { Router } from "express";
import { google } from "googleapis";
import { requireAuth } from "../middleware/auth.js";
import SavedVideo from "../models/SavedVideo.js";

const router = Router();
router.use(requireAuth);

router.get("/saved", async (req, res) => {
  try {
    const { subject, language } = req.query;
    const q = { userId: req.userId };
    if (subject) q.subject = String(subject);
    if (language) q.language = String(language);
    const videos = await SavedVideo.find(q).sort({ updatedAt: -1 }).limit(200);
    res.json({ videos });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Failed to load saved videos" });
  }
});

// POST /api/videos/progress - update progress or mark completed
router.post("/progress", async (req, res) => {
  try {
    const {
      videoId,
      completed = false,
      progressPercent = 0,
      lastWatchedPosition = 0,
      title = "",
      channelTitle = "",
      thumbnail = "",
      subject = "general",
    } = req.body || {};

    if (!videoId) return res.status(400).json({ error: "videoId required" });

    const doc = await SavedVideo.findOneAndUpdate(
      { userId: req.userId, videoId: String(videoId) },
      {
        $set: {
          completed: Boolean(completed),
          progressPercent: Number(progressPercent || 0),
          lastWatchedPosition: Number(lastWatchedPosition || 0),
          ...(title ? { title: String(title) } : {}),
          ...(channelTitle ? { channelTitle: String(channelTitle) } : {}),
          ...(thumbnail ? { thumbnail: String(thumbnail) } : {}),
          ...(subject ? { subject: String(subject) } : {}),
        },
      },
      { upsert: true, new: true }
    );
    res.json({ video: doc });
  } catch (e) {
    console.error("Failed to update video progress:", e);
    res.status(500).json({ error: "Failed to update video progress" });
  }
});

router.get("/progress/:videoId", async (req, res) => {
  try {
    const doc = await SavedVideo.findOne({ userId: req.userId, videoId: req.params.videoId });
    res.json({ video: doc || null });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Failed to fetch progress" });
  }
});

router.post("/saved", async (req, res) => {
  try {
    const { videoId, title = "", channelTitle = "", thumbnail = "", subject = "", language = "en" } = req.body || {};
    if (!videoId) return res.status(400).json({ error: "videoId required" });
    const doc = await SavedVideo.findOneAndUpdate(
      { userId: req.userId, videoId: String(videoId) },
      {
        $set: {
          title: String(title || ""),
          channelTitle: String(channelTitle || ""),
          thumbnail: String(thumbnail || ""),
          subject: String(subject || ""),
          language: String(language || "en"),
        },
      },
      { upsert: true, new: true }
    );
    res.status(201).json({ video: doc });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Failed to save video" });
  }
});

router.delete("/saved/:videoId", async (req, res) => {
  try {
    const r = await SavedVideo.deleteOne({ userId: req.userId, videoId: req.params.videoId });
    if (!r.deletedCount) return res.status(404).json({ error: "Not found" });
    res.json({ ok: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Failed to remove video" });
  }
});

router.get("/recommended", async (req, res) => {
  try {
    const videos = await SavedVideo.find({ userId: req.userId }).sort({ createdAt: -1 }).limit(12);
    res.json({ videos });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Failed to load recommendations" });
  }
});

router.get("/search", async (req, res) => {
  try {
    const q = req.query.q;
    const language = req.query.language;
    if (!q || typeof q !== "string") {
      return res.status(400).json({ error: "Query parameter q required" });
    }
    const key = process.env.YOUTUBE_API_KEY;
    if (!key) {
      return res.status(503).json({
        error: "YOUTUBE_API_KEY not configured",
      });
    }
    const youtube = google.youtube({ version: "v3", auth: key });
    const resp = await youtube.search.list({
      part: ["snippet"],
      maxResults: 12,
      q,
      type: ["video"],
      safeSearch: "strict",
      relevanceLanguage: typeof language === "string" && language ? language : "en",
    });
    const items =
      resp.data.items?.map((item) => ({
        id: item.id?.videoId,
        title: item.snippet?.title || "",
        channelTitle: item.snippet?.channelTitle || "",
        description: item.snippet?.description || "",
        thumbnail: item.snippet?.thumbnails?.medium?.url || item.snippet?.thumbnails?.high?.url || item.snippet?.thumbnails?.default?.url || "",
        publishedAt: item.snippet?.publishedAt || "",
      })) ?? [];
    res.json({ items });
  } catch (e) {
    console.error("YouTube search error:", e);
    res.status(500).json({
      error: e.message || "YouTube search failed",
    });
  }
});

export default router;
