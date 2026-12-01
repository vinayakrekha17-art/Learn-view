import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { completeAI } from "../lib/ai.js";
import Note from "../models/Note.js";

const router = Router();
router.use(requireAuth);

// GET /api/notes - list notes with optional search, noteType, videoId filter
router.get("/", async (req, res) => {
  try {
    const { q, noteType, videoId, subject, difficulty } = req.query;
    const filter = { userId: req.userId };

    if (noteType) {
      filter.noteType = String(noteType);
    }
    if (videoId) {
      filter.videoId = String(videoId);
    }
    if (subject && subject !== "All") {
      filter.subject = String(subject);
    }
    if (difficulty && difficulty !== "All") {
      filter.difficulty = String(difficulty);
    }
    if (q && typeof q === "string" && q.trim()) {
      const term = q.trim();
      filter.$or = [
        { topic: { $regex: term, $options: "i" } },
        { content: { $regex: term, $options: "i" } },
        { videoTitle: { $regex: term, $options: "i" } },
        { tags: { $in: [new RegExp(term, "i")] } },
      ];
    }

    const notes = await Note.find(filter)
      .sort({ updatedAt: -1 })
      .limit(100);

    res.json({ notes });
  } catch (e) {
    console.error("Error fetching notes:", e);
    res.status(500).json({ error: "Failed to load notes" });
  }
});

// GET /api/notes/:id - get specific note
router.get("/:id", async (req, res) => {
  try {
    const note = await Note.findOne({ _id: req.params.id, userId: req.userId });
    if (!note) return res.status(404).json({ error: "Note not found" });
    res.json({ note });
  } catch (e) {
    console.error("Error fetching note:", e);
    res.status(500).json({ error: "Failed to load note" });
  }
});

// POST /api/notes - create or upsert note (e.g. for personal video notes)
router.post("/", async (req, res) => {
  try {
    const {
      topic,
      content,
      subject = "General",
      difficulty = "intermediate",
      summary = "",
      noteType = "ai_generated",
      videoId = null,
      videoTitle = "",
      diagramData = null,
      tags = [],
    } = req.body || {};

    if (!topic || typeof topic !== "string" || !topic.trim()) {
      return res.status(400).json({ error: "Topic title is required" });
    }

    // Upsert behavior if it's a personal video note with a videoId
    if (noteType === "personal_video" && videoId) {
      const existing = await Note.findOne({ userId: req.userId, videoId: String(videoId) });
      if (existing) {
        existing.topic = topic.trim();
        existing.content = content || "";
        existing.videoTitle = videoTitle || existing.videoTitle;
        if (diagramData !== undefined) existing.diagramData = diagramData;
        if (summary) existing.summary = summary;
        if (subject) existing.subject = subject;
        if (difficulty) existing.difficulty = difficulty;
        if (tags && Array.isArray(tags)) existing.tags = tags;
        await existing.save();
        return res.json({ note: existing, upserted: true });
      }
    }

    const newNote = await Note.create({
      userId: req.userId,
      topic: topic.trim(),
      content: content || "",
      subject: subject || "General",
      difficulty: ["beginner", "intermediate", "advanced"].includes(difficulty)
        ? difficulty
        : "intermediate",
      summary: summary || "",
      noteType: noteType === "personal_video" ? "personal_video" : "ai_generated",
      videoId: videoId ? String(videoId) : null,
      videoTitle: videoTitle || "",
      diagramData: diagramData || null,
      tags: Array.isArray(tags) ? tags : [],
    });

    res.status(201).json({ note: newNote });
  } catch (e) {
    console.error("Error saving note:", e);
    res.status(500).json({ error: e.message || "Failed to save note" });
  }
});

// PUT /api/notes/:id - update existing note
router.put("/:id", async (req, res) => {
  try {
    const {
      topic,
      content,
      subject,
      difficulty,
      summary,
      diagramData,
      tags,
      bookmarked,
    } = req.body || {};

    const note = await Note.findOne({ _id: req.params.id, userId: req.userId });
    if (!note) return res.status(404).json({ error: "Note not found" });

    if (topic !== undefined) note.topic = String(topic).trim();
    if (content !== undefined) note.content = String(content);
    if (subject !== undefined) note.subject = String(subject).trim();
    if (difficulty !== undefined && ["beginner", "intermediate", "advanced"].includes(difficulty)) {
      note.difficulty = difficulty;
    }
    if (summary !== undefined) note.summary = String(summary);
    if (diagramData !== undefined) note.diagramData = diagramData;
    if (tags !== undefined && Array.isArray(tags)) note.tags = tags;
    if (bookmarked !== undefined) note.bookmarked = Boolean(bookmarked);

    await note.save();
    res.json({ note });
  } catch (e) {
    console.error("Error updating note:", e);
    res.status(500).json({ error: e.message || "Failed to update note" });
  }
});

// PATCH /api/notes/:id/bookmark - toggle bookmark
router.patch("/:id/bookmark", async (req, res) => {
  try {
    const { bookmarked } = req.body || {};
    const note = await Note.findOneAndUpdate(
      { _id: req.params.id, userId: req.userId },
      { $set: { bookmarked: Boolean(bookmarked) } },
      { new: true }
    );
    if (!note) return res.status(404).json({ error: "Note not found" });
    res.json({ note });
  } catch (e) {
    console.error("Error updating bookmark:", e);
    res.status(500).json({ error: "Failed to update bookmark" });
  }
});

// DELETE /api/notes/:id - delete note
router.delete("/:id", async (req, res) => {
  try {
    const r = await Note.deleteOne({ _id: req.params.id, userId: req.userId });
    if (!r.deletedCount) return res.status(404).json({ error: "Note not found" });
    res.json({ ok: true, message: "Note deleted successfully" });
  } catch (e) {
    console.error("Error deleting note:", e);
    res.status(500).json({ error: "Failed to delete note" });
  }
});

// POST /api/notes/generate - AI Note Generation with Gemini
router.post("/generate", async (req, res) => {
  try {
    const { topic, subject = "General", difficulty = "intermediate", save = false } = req.body || {};

    if (!topic || typeof topic !== "string" || !topic.trim()) {
      return res.status(400).json({ error: "Please enter a topic to generate notes." });
    }

    const cleanTopic = topic.trim();
    const cleanSubject = (subject || "General").trim();
    const cleanDiff = ["beginner", "intermediate", "advanced"].includes(difficulty)
      ? difficulty
      : "intermediate";

    const difficultyGuide = {
      beginner: "Target high school or entry-level students. Use clear intuitive analogies, foundational terminology, avoid confusing jargon without explaining it first.",
      intermediate: "Target undergraduate university curriculum. Provide solid academic depth, formal concepts, practical examples, architecture, and balanced theoretical rigor.",
      advanced: "Target senior university students and engineers. Provide deep technical explanations, internal mechanisms, edge cases, formulas/proofs or code architectures, and production trade-offs.",
    };

    const systemPrompt = `You are StudySense AI, an expert university academic professor and curriculum specialist.
Your goal is to generate structured, accurate, highly educational study and revision notes for students.
Always provide factual, well-organized explanations. Do not fabricate citations, fake quotes, or imaginary textbook names.`;

    const userPrompt = `Generate comprehensive, structured study notes for the following topic:

Topic: "${cleanTopic}"
Subject / Field: "${cleanSubject}"
Complexity Level: "${cleanDiff.toUpperCase()}" (${difficultyGuide[cleanDiff]})

Follow this exact markdown structure for the notes:

# ${cleanTopic}

## 1. Topic Introduction & Overview
(A clear, engaging conceptual introduction explaining what ${cleanTopic} is, why it exists, and its fundamental purpose.)

## 2. Important Definitions & Core Terminology
(Bullet points of key terms, acronyms, and authoritative definitions essential for understanding.)

## 3. Detailed Explanation
(A thorough, step-by-step breakdown of how it works, core theoretical principles, and operational mechanisms.)

## 4. Key Concepts & Architecture
(Core components, structural pillars, formulas, diagrams/ASCII flowcharts, or system models.)

## 5. Practical Examples & Real-World Use Cases
(Clear real-world examples, code snippets with explanations if applicable, or step-by-step walkthroughs.)

## 6. Advantages & Disadvantages (or Trade-offs)
(A balanced analysis of advantages, disadvantages, comparison points, or technical trade-offs.)

## 7. Important Points for Examinations & Common Mistakes
(High-yield exam review points, common misconceptions/pitfalls students make, and how to avoid them.)

## 8. Summary & Quick Revision Takeaways
(Concise bulleted summary capturing the absolute essentials for last-minute revision.)

Format with clean Markdown headings, bullet points, and code/quote blocks where appropriate.`;

    const text = await completeAI({
      system: systemPrompt,
      user: userPrompt,
    });

    if (!text || !text.trim()) {
      throw new Error("Received empty notes from AI service");
    }

    let savedNote = null;
    if (save) {
      savedNote = await Note.create({
        userId: req.userId,
        topic: cleanTopic,
        subject: cleanSubject,
        difficulty: cleanDiff,
        content: text,
        noteType: "ai_generated",
        summary: `AI Generated notes on ${cleanTopic} (${cleanDiff})`,
      });
    }

    res.json({
      notes: text,
      note: savedNote,
      topic: cleanTopic,
      subject: cleanSubject,
      difficulty: cleanDiff,
    });
  } catch (e) {
    console.error("Error generating notes:", e);
    res.status(500).json({
      error: e.message || "Notes generation failed. Please check your API key or connection.",
    });
  }
});

export default router;
