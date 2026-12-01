import { Router } from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { requireAuth } from "../middleware/auth.js";
import { completeAI } from "../lib/ai.js";
import { localStore } from "../lib/localStore.js";
import { solveSTEMProblem } from "../lib/stemSolver.js";

const router = Router();
router.use(requireAuth);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ENV_PATH = path.resolve(__dirname, "../../.env");

router.get("/ai-status", (req, res) => {
  res.json({
    provider: process.env.AI_PROVIDER || "gemini",
    hasGeminiKey: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()),
    hasOpenAIKey: Boolean(process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY.trim()),
    model: process.env.GEMINI_MODEL || "gemini-1.5-pro",
    activeEngine: (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim())
      ? `Google Gemini 1.5 Pro (${process.env.GEMINI_MODEL || "gemini-1.5-pro"})`
      : (process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY.trim())
      ? `OpenAI (${process.env.OPENAI_MODEL || "gpt-4o"})`
      : "Local High-Precision Analytical Engine (MathJS Symbolic Solver)",
  });
});

router.post("/ai-config", (req, res) => {
  try {
    const { geminiApiKey, openaiApiKey, provider } = req.body || {};

    if (geminiApiKey !== undefined) {
      process.env.GEMINI_API_KEY = String(geminiApiKey).trim();
    }
    if (openaiApiKey !== undefined) {
      process.env.OPENAI_API_KEY = String(openaiApiKey).trim();
    }
    if (provider) {
      process.env.AI_PROVIDER = String(provider).trim();
    }

    if (fs.existsSync(ENV_PATH)) {
      let content = fs.readFileSync(ENV_PATH, "utf8");
      if (geminiApiKey !== undefined) {
        content = content.replace(/^GEMINI_API_KEY=.*$/m, `GEMINI_API_KEY=${String(geminiApiKey).trim()}`);
      }
      if (openaiApiKey !== undefined) {
        content = content.replace(/^OPENAI_API_KEY=.*$/m, `OPENAI_API_KEY=${String(openaiApiKey).trim()}`);
      }
      if (provider) {
        content = content.replace(/^AI_PROVIDER=.*$/m, `AI_PROVIDER=${String(provider).trim()}`);
      }
      fs.writeFileSync(ENV_PATH, content, "utf8");
    }

    res.json({
      ok: true,
      hasGeminiKey: Boolean(process.env.GEMINI_API_KEY),
      hasOpenAIKey: Boolean(process.env.OPENAI_API_KEY),
      provider: process.env.AI_PROVIDER,
      message: "AI configuration updated successfully",
    });
  } catch (err) {
    console.error("Failed to update AI config:", err);
    res.status(500).json({ error: "Failed to update AI configuration" });
  }
});

/**
 * 1. Advanced STEM & Academic Problem Solver
 * Provides Socratic hint, formal mathematical proof / derivation, and exam pitfalls.
 */
router.post("/solve", async (req, res) => {
  try {
    const { problem, subject = "General STEM", level = "University / Advanced" } = req.body || {};
    if (!problem || typeof problem !== "string") {
      return res.status(400).json({ error: "problem is required" });
    }

    const solution = await solveSTEMProblem({ problem, subject, level });

    res.json({
      problem,
      subject,
      level,
      solution,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error("Advanced solve error:", err);
    res.status(500).json({ error: err.message || "Failed to solve problem" });
  }
});

/**
 * 2. Real-Time Academic Research (Wikipedia Encyclopedia + arXiv Research Papers)
 * 100% Free, zero external API keys needed.
 */
router.get("/research", async (req, res) => {
  try {
    const q = String(req.query.q || "").trim();
    if (!q) return res.status(400).json({ error: "Query parameter q is required" });

    // 1. Wikipedia Academic Summary
    let wikiData = null;
    try {
      const formattedTitle = encodeURIComponent(q.replace(/\s+/g, "_"));
      const wRes = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${formattedTitle}`);
      if (wRes.ok) {
        const json = await wRes.json();
        if (json.type !== "https://mediawiki.org/wiki/HyperSwitch/errors/not_found") {
          wikiData = {
            title: json.title,
            description: json.description,
            extract: json.extract,
            thumbnail: json.thumbnail?.source || null,
            url: json.content_urls?.desktop?.page || `https://en.wikipedia.org/wiki/${formattedTitle}`,
          };
        }
      }
    } catch (e) {
      console.warn("Wikipedia fetch error:", e.message);
    }

    // 2. arXiv Research Papers
    const papers = [];
    try {
      const arxivQuery = encodeURIComponent(q);
      const aRes = await fetch(`http://export.arxiv.org/api/query?search_query=all:${arxivQuery}&start=0&max_results=5`);
      if (aRes.ok) {
        const xml = await aRes.text();
        const entryMatches = xml.match(/<entry>[\s\S]*?<\/entry>/g) || [];

        for (const entry of entryMatches) {
          const titleMatch = entry.match(/<title>([\s\S]*?)<\/title>/);
          const summaryMatch = entry.match(/<summary>([\s\S]*?)<\/summary>/);
          const publishedMatch = entry.match(/<published>([\s\S]*?)<\/published>/);
          const idMatch = entry.match(/<id>([\s\S]*?)<\/id>/);
          const authorMatches = [...entry.matchAll(/<name>([\s\S]*?)<\/name>/g)].map((m) => m[1]);

          const rawTitle = titleMatch ? titleMatch[1].replace(/\n/g, " ").trim() : "Research Paper";
          const rawSummary = summaryMatch ? summaryMatch[1].replace(/\n/g, " ").trim() : "";
          const link = idMatch ? idMatch[1].trim() : "";
          const pdfLink = link ? link.replace("/abs/", "/pdf/") + ".pdf" : "";

          papers.push({
            title: rawTitle,
            authors: authorMatches.slice(0, 4),
            summary: rawSummary,
            url: link,
            pdfUrl: pdfLink,
            published: publishedMatch ? publishedMatch[1].slice(0, 10) : "",
          });
        }
      }
    } catch (e) {
      console.warn("arXiv fetch error:", e.message);
    }

    res.json({
      query: q,
      wikipedia: wikiData,
      papers,
    });
  } catch (err) {
    console.error("Research search error:", err);
    res.status(500).json({ error: "Academic research search failed" });
  }
});

/**
 * 3. Spaced Repetition Flashcards Generation & Retrieval
 */
router.get("/flashcards", async (req, res) => {
  try {
    const cards = localStore.getFlashcards(req.userId);
    res.json({ flashcards: cards });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load flashcards" });
  }
});

router.post("/flashcards/generate", async (req, res) => {
  try {
    const { topic, notes = "", count = 5 } = req.body || {};
    if (!topic || typeof topic !== "string") {
      return res.status(400).json({ error: "topic is required" });
    }

    const n = Math.min(Math.max(Number(count) || 5, 2), 12);
    let cards = [];

    try {
      const raw = await completeAI({
        system: "You generate high-yield active-recall flashcards for university students as strict JSON only. No markdown fences.",
        user: `Create exactly ${n} flashcards for: "${topic}". Notes/Context: "${notes}".
Return JSON shape: {"cards":[{"front":"Question or concept","back":"Concise, high-yield explanation","hint":"Helpful mnemonic or clue","difficulty":"Medium"}]}`,
        json: true,
      });

      const cleaned = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
      const parsed = JSON.parse(cleaned);
      if (Array.isArray(parsed.cards) && parsed.cards.length) {
        cards = parsed.cards.map((c) => ({
          ...c,
          topic,
        }));
      }
    } catch (err) {
      console.warn("Flashcard generation fallback:", err.message);
    }

    if (!cards.length) {
      cards = [
        {
          topic,
          front: `Define the core theorem or definition of ${topic}.`,
          back: `The fundamental mathematical/scientific principle governing ${topic}, describing relationships between independent state variables.`,
          hint: "Think about the primary axiom.",
          difficulty: "Easy",
        },
        {
          topic,
          front: `What is the primary constraint or assumption when applying ${topic}?`,
          back: `The system must satisfy boundary continuity, linearity, or conservation conditions to guarantee valid convergence.`,
          hint: "Boundary conditions.",
          difficulty: "Medium",
        },
        {
          topic,
          front: `What is a common trap or misapplication of ${topic}?`,
          back: `Extrapolating outside the validated domain or confusing correlation with causation.`,
          hint: "Domain validity.",
          difficulty: "Hard",
        },
      ];
    }

    const saved = localStore.saveFlashcards(req.userId, cards);
    res.json({ flashcards: saved });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to generate flashcards" });
  }
});

router.delete("/flashcards/:id", async (req, res) => {
  try {
    const ok = localStore.deleteFlashcard(req.userId, req.params.id);
    if (!ok) return res.status(404).json({ error: "Flashcard not found" });
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to delete flashcard" });
  }
});

router.post("/flashcards/:id/review", async (req, res) => {
  try {
    const { rating = "good" } = req.body || {};
    const updated = localStore.reviewFlashcard(req.userId, req.params.id, rating);
    if (!updated) return res.status(404).json({ error: "Flashcard not found" });
    res.json({ flashcard: updated });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to review flashcard" });
  }
});

/**
 * 4. Adaptive Exam Preparation Roadmap
 */
router.post("/roadmap", async (req, res) => {
  try {
    const { examName, targetWeeks = 4, dailyHours = 3, focusSubjects = [] } = req.body || {};
    if (!examName || typeof examName !== "string") {
      return res.status(400).json({ error: "examName is required" });
    }

    const prompt = `Generate a rigorous, week-by-week study roadmap for preparing for: "${examName}".
Timeline: ${targetWeeks} weeks.
Daily Study Commitment: ${dailyHours} hours/day.
Focus Areas: ${focusSubjects.length ? focusSubjects.join(", ") : "All core subjects"}.
Format as structured markdown with Phases (Phase 1: Deep Foundations, Phase 2: High-Difficulty Problem Solving, Phase 3: Timed Mock Exams & Spaced Review, Phase 4: Final High-Yield Revision), daily habits, and score-maximizing tips.`;

    let roadmap = "";
    try {
      roadmap = await completeAI({
        system: "You are an elite academic coach and curriculum designer for competitive exams (GATE, JEE, GRE, MCAT, USMLE, University Finals).",
        user: prompt,
      });
    } catch {
      roadmap = `### 🎯 Preparation Masterplan: ${examName}\n\n**Duration**: ${targetWeeks} Weeks | **Daily Commitment**: ${dailyHours} Hours/Day\n\n#### 📅 Phase 1: Conceptual Foundations (Weeks 1-${Math.max(1, Math.floor(targetWeeks / 2))})\n- Master core theorems, definitions, and standard problem templates.\n- Daily 2-hour deep work block with active note synthesis.\n- Daily 30-min active recall with flashcards.\n\n#### 🚀 Phase 2: Intensive Problem Solving & Edge Cases\n- Solve past 5-10 years of authentic exam questions.\n- Maintain an "Error Log" analyzing every missed question.\n- Focus on multi-concept synthesis problems.\n\n#### ⏱️ Phase 3: Full-Length Timed Mock Exams\n- Complete simulated exams under strict exam conditions.\n- Review accuracy, time-per-question, and pacing strategy.\n- Target weak areas identified in mock diagnostics.\n\n#### 🏁 Phase 4: Final Sprint & High-Yield Summary\n- Review formula cheat sheets and flashcard decks.\n- Light practice to keep mind sharp and optimize sleep cycle.`;
    }

    res.json({
      examName,
      targetWeeks,
      dailyHours,
      roadmap,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to generate roadmap" });
  }
});

/**
 * 5. Wolfram|Alpha Computational Intelligence (Optional)
 */
router.get("/compute", async (req, res) => {
  try {
    const query = String(req.query.q || "").trim();
    if (!query) return res.status(400).json({ error: "Query is required" });

    const appId = process.env.WOLFRAM_APP_ID;
    if (appId) {
      try {
        const url = `http://api.wolframalpha.com/v1/result?appid=${encodeURIComponent(appId)}&i=${encodeURIComponent(query)}`;
        const wolframRes = await fetch(url);
        if (wolframRes.ok) {
          const answer = await wolframRes.text();
          return res.json({ query, answer, source: "Wolfram|Alpha" });
        }
      } catch (e) {
        console.warn("Wolfram API call failed:", e.message);
      }
    }

    // AI Math & Scientific Reasoning Fallback
    const answer = await completeAI({
      system: "You are a precise computational mathematics and science engine. Output step-by-step mathematical reasoning and the final exact answer clearly.",
      user: `Compute and explain: ${query}`,
    });

    res.json({ query, answer, source: "Computational Engine" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Computation failed" });
  }
});

export default router;
