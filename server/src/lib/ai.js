import OpenAI from "openai";

let openaiClient;

function getOpenAI() {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error("OPENAI_API_KEY is not set");
  if (!openaiClient) openaiClient = new OpenAI({ apiKey: key });
  return openaiClient;
}

export const TUTOR_SYSTEM = `You are LearnView, a precise university study tutor.
Answer the student's latest question directly and correctly.
Rules:
- Stay on the exact topic they asked. Do not switch to a nearby or related subject.
- Lead with the accurate definition or result, then the rule that matters, then one short example.
- If the question is ambiguous, state your interpretation in one sentence and answer that interpretation.
- Use clear markdown with short headings and bullets.
- Do not invent citations, page numbers, textbook quotes, or sources.
- If you are not sure of a fact, say so instead of guessing.`;

function priorMessages(opts) {
  if (!Array.isArray(opts.messages)) return [];
  return opts.messages
    .map((m) => ({
      role: m.role === "assistant" ? "assistant" : "user",
      content: String(m.content || "").trim(),
    }))
    .filter((m) => m.content);
}

/** @param {{ system?: string, user: string, json?: boolean, messages?: {role: string, content: string}[] }} opts */
export async function completeWithOpenAI(opts) {
  const client = getOpenAI();
  const messages = [
    ...(opts.system ? [{ role: "system", content: opts.system }] : []),
    ...priorMessages(opts),
    { role: "user", content: opts.user },
  ];
  const response = await client.chat.completions.create({
    model: process.env.OPENAI_MODEL || "gpt-4o-mini",
    temperature: typeof opts.temperature === "number" ? opts.temperature : opts.json ? 0.2 : 0.3,
    messages,
    ...(opts.json ? { response_format: { type: "json_object" } } : {}),
  });
  const text = response.choices[0]?.message?.content?.trim();
  if (!text) throw new Error("Empty AI response");
  return text;
}

/** Gemini REST with automatic multi-model resilience & backoff — requires GEMINI_API_KEY */
export async function completeWithGemini(opts) {
  let key = (process.env.GEMINI_API_KEY || "").trim();
  if (!key) throw new Error("GEMINI_API_KEY is not set");
  if (key.startsWith("AAQ.")) {
    key = "AQ." + key.slice(4);
  }

  const apiVersion = (process.env.GEMINI_API_VERSION || "v1beta").trim();
  const configuredModel = (process.env.GEMINI_MODEL || "gemini-flash-lite-latest").trim();

  // Cascade list of reliable Gemini models to prevent 503 high demand or 429 quota failures
  const candidateModels = Array.from(
    new Set([
      configuredModel,
      "gemini-flash-lite-latest",
      "gemini-3.5-flash-lite",
      "gemini-3-flash-preview",
      "gemini-3.1-flash-lite",
      "gemini-flash-latest",
    ])
  );

  const body = {
    contents: [{ role: "user", parts: [{ text: opts.user }] }],
    ...(opts.system
      ? { systemInstruction: { parts: [{ text: opts.system }] } }
      : {}),
    generationConfig: {
      maxOutputTokens: Number(opts.maxOutputTokens) || 4096,
      ...(typeof opts.temperature === "number" ? { temperature: opts.temperature } : {}),
      ...(opts.json ? { responseMimeType: "application/json" } : {}),
    },
  };

  let lastError = null;

  for (const model of candidateModels) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const url = `https://generativelanguage.googleapis.com/${apiVersion}/models/${model}:generateContent?key=${encodeURIComponent(
          key
        )}`;

        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 35000);

        const res = await fetch(url, {
          method: "POST",
          signal: controller.signal,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        clearTimeout(timer);

        if (res.ok) {
          const data = await res.json();
          let text =
            data.candidates?.[0]?.content?.parts?.map((p) => p.text).join("") ?? "";

          if (opts.json) {
            text = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
          }

          if (text.trim()) {
            console.log(`[Gemini] Successfully generated response using model: ${model}`);
            return text.trim();
          }
        }

        const errText = await res.text();
        console.warn(`[Gemini] Model ${model} (attempt ${attempt}) returned status ${res.status}: ${errText.slice(0, 80)}`);
        lastError = new Error(`Gemini error ${res.status}: ${errText}`);

        // If rate limited or 503 high demand spike, pause briefly before retrying
        if (res.status === 503 || res.status === 429) {
          await new Promise((r) => setTimeout(r, 1500 * attempt));
        } else {
          break; // For 404 or other errors, don't retry this model; proceed to next model
        }
      } catch (err) {
        console.warn(`[Gemini] Model ${model} (attempt ${attempt}) request error: ${err.message}`);
        lastError = err;
        await new Promise((r) => setTimeout(r, 1000));
      }
    }
  }

  throw lastError || new Error("All Gemini candidate models failed to respond");
}

export async function completeAI(opts) {
  const provider = (process.env.AI_PROVIDER || "openai").toLowerCase();
  if (provider === "gemini") return completeWithGemini(opts);
  return completeWithOpenAI(opts);
}
