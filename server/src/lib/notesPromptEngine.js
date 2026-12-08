/**
 * StudySense AI Notes Prompt & Relevance Validation Engine
 * Ensures generated study notes stay strictly within the requested topic scope,
 * control explanation depth (not topic expansion) by difficulty level,
 * select topic-appropriate structures, and validate output before display.
 */

export const NOTES_SYSTEM_POLICY = `You are an expert academic tutor.

Your task is to generate accurate, focused, and relevant study notes based on the exact topic provided by the student.

Understand the topic before generating content.

Stay strictly within the requested topic and its directly relevant concepts.

Do not unnecessarily broaden the topic.

Do not include unrelated advanced concepts merely because they belong to the same academic subject.

The selected difficulty level controls explanation depth, not topic scope.

Every heading, paragraph, example, formula, and question must directly support understanding of the requested topic.

Prioritize factual accuracy and academic correctness.

Use clear, organized, student-friendly explanations.

Do not fabricate facts, references, formulas, or answers.

If a topic is ambiguous, ask for clarification or explicitly state the interpretation being used.

Generate complete but concise notes without unnecessary information.`;

const TANGENTIAL_ML_MATH_TOPICS = [
  "stochastic gradient descent",
  "gradient descent",
  "curse of dimensionality",
  "hypothesis space",
  "loss function formulation",
  "optimization landscape",
  "backpropagation",
  "vc dimension",
  "pac learning",
  "statistical learning theory",
  "lagrange multiplier",
  "hessian matrix",
  "kullback-leibler",
  "markov decision process",
  "bellman equation",
];

/**
 * Classifies topic type & expected complexity so note structure and length match the query.
 */
export function analyzeTopicRequest(topic, subject = "General") {
  const cleanTopic = String(topic || "").trim();
  const lower = cleanTopic.toLowerCase();
  const lowerSub = String(subject || "").toLowerCase();

  const isDefinitionQuery =
    /^(what\s+is|what\s+are|define|definition\s+of|meaning\s+of|explain\s+briefly|introduction\s+to|overview\s+of|basics?\s+of)\b/i.test(
      cleanTopic
    ) || cleanTopic.split(/\s+/).length <= 3;

  const isAlgorithm =
    /\b(algorithm|sort|quicksort|mergesort|heapsort|search|bfs|dfs|dijkstra|bellman|kruskal|prim|dynamic programming|greedy|backtracking|recursion|tree|graph|traversal|complexity)\b/i.test(
      lower
    );

  const isProgramming =
    /\b(syntax|code|function|class|object|inheritance|polymorphism|encapsulation|abstraction|interface|pointer|array|list|dictionary|closure|decorator|async|promise|thread|exception|loop|recursion)\b/i.test(
      lower
    ) && !/\b(osi|tcp|normalization|sql|acid)\b/i.test(lower);

  const isDBMS =
    /\b(dbms|database|sql|normalization|1nf|2nf|3nf|bcnf|acid|transaction|join|index|b\+? tree|er model|relational|concurrency|deadlock|trigger|view)\b/i.test(
      lower
    ) || /\bdatabase|dbms\b/i.test(lowerSub);

  const isNetworking =
    /\b(tcp|udp|ip|osi|http|https|dns|dhcp|arp|routing|subnet|firewall|socket|protocol|network|lan|wan|mac address|packet|switching)\b/i.test(
      lower
    ) || /\bnetwork\b/i.test(lowerSub);

  let category = "conceptual";
  if (isAlgorithm && !/^what\s+is\b/i.test(lower)) category = "algorithm";
  else if (isDBMS) category = "dbms";
  else if (isNetworking) category = "networking";
  else if (isProgramming) category = "programming";
  else if (isDefinitionQuery) category = "definition";

  let complexity = "medium";
  if (
    /^(what\s+is|what\s+are|define|meaning\s+of)\b/i.test(lower) &&
    cleanTopic.split(/\s+/).length <= 6
  ) {
    complexity = "simple";
  } else if (
    /\b(vs|comparison|architecture|implementation|derivation|proof|multi|end-to-end|system design)\b/i.test(
      lower
    ) ||
    cleanTopic.split(/\s+/).length >= 7
  ) {
    complexity = "complex";
  }

  return {
    cleanTopic,
    category,
    complexity,
    isDefinitionQuery,
  };
}

/**
 * Provides adaptive, topic-specific section guidance (never a forced rigid template).
 */
function getAdaptiveStructureGuide(analysis) {
  switch (analysis.category) {
    case "definition":
      return `Use a concise, definition-focused structure adapted to "${analysis.cleanTopic}". Relevant sections typically include:
- Meaning & Clear Definition
- Main Objectives / Purpose
- Key Characteristics
- Types or Categories (with brief, accurate qualification)
- Basic Working Principle (high-level, without unnecessary math derivations)
- Real-World Examples & Practical Applications
- Advantages & Limitations
- Short Conclusion & Focused Exam Q&A (only if helpful)
Omit any section that does not directly clarify "${analysis.cleanTopic}".`;

    case "algorithm":
      return `Use an algorithm-focused structure adapted to "${analysis.cleanTopic}". Relevant sections typically include:
- Introduction & Purpose
- Clear Definition / Problem Statement
- Working Principle
- Step-by-Step Algorithm & Clean Pseudocode
- Concrete Walkthrough Example (step-by-step trace)
- Time Complexity (Best, Average, Worst) & Space Complexity
- Practical Applications & Key Exam Takeaways
Include only sections directly needed for "${analysis.cleanTopic}".`;

    case "programming":
      return `Use a programming-concept structure adapted to "${analysis.cleanTopic}". Relevant sections typically include:
- Definition & Core Idea
- Syntax
- How It Works
- Clean Code Example with Expected Output & Brief Explanation
- Common Mistakes / Best Practices
- Practical Applications & Short Q&A
Include only sections relevant to "${analysis.cleanTopic}".`;

    case "dbms":
      return `Use a DBMS-focused structure adapted to "${analysis.cleanTopic}". Relevant sections typically include:
- Definition & Purpose
- How It Works / Core Rules
- Types or Components (if applicable)
- Concrete Table / Data / SQL Example (only where directly applicable)
- Advantages & Limitations
- University Exam Key Points & Q&A
Include only sections directly relevant to "${analysis.cleanTopic}".`;

    case "networking":
      return `Use a networking-focused structure adapted to "${analysis.cleanTopic}". Relevant sections typically include:
- Definition & Purpose
- Architecture / Components (or Layers, if applicable)
- Working Mechanism & Protocols Involved
- Simple Text/ASCII Diagram (only if it clarifies flow)
- Practical Applications
- Advantages & Limitations
Include only sections directly relevant to "${analysis.cleanTopic}".`;

    default:
      return `Choose ONLY headings and sections that directly help explain "${analysis.cleanTopic}". Typical relevant sections may include Definition, Core Principles, Working Mechanism, Concrete Examples, Applications, Advantages & Limitations, and Short Practice Q&A — omit anything unnecessary.`;
  }
}

/**
 * Controls explanation depth by difficulty WITHOUT expanding topic scope.
 */
function getDifficultyDepthGuide(difficulty, cleanTopic) {
  switch (difficulty) {
    case "beginner":
      return `BEGINNER LEVEL (Controls explanation depth ONLY, NOT topic scope):
- Audience: Students learning "${cleanTopic}" for the first time.
- Style: Simple, clear English; explain step-by-step; define any essential term immediately.
- Include: Clear definitions, everyday analogies/examples, a simple text diagram if genuinely helpful, important points to remember, and 2–3 short examination questions with direct, accurate answers.
- Strictly avoid: Unnecessary jargon, mathematical derivations, and advanced subtopics outside "${cleanTopic}".`;

    case "advanced":
      return `ADVANCED LEVEL (Controls explanation depth ONLY, NOT topic scope):
- Audience: Students who already understand the basics and want deeper technical precision on "${cleanTopic}".
- Style: Precise technical terminology, deeper explanation of internal mechanisms and conceptual foundations directly belonging to "${cleanTopic}", technical examples, practical applications, important limitations/comparisons, and 2–3 focused technical Q&As.
- CRITICAL BOUNDARY: "Advanced" means explaining "${cleanTopic}" itself in greater technical precision. Do NOT drift into tangential mathematical subfields (e.g., do NOT turn an introductory topic like "What is AI?" into Stochastic Gradient Descent, Loss Function formulations, Hypothesis Spaces, Curse of Dimensionality, or Optimization Landscapes unless the student explicitly asked for those topics).`;

    case "intermediate":
    default:
      return `INTERMEDIATE LEVEL (Controls explanation depth ONLY, NOT topic scope):
- Audience: Engineering / university students preparing for academic examinations.
- Style: Accurate technical definitions, clear explanation of characteristics and working principles of "${cleanTopic}", relevant technical examples, advantages & disadvantages, real-world applications, a concise comparison/diagram where useful, and 2–3 exam-oriented questions with concise, accurate answers.
- Strictly stay within the exact scope of "${cleanTopic}".`;
  }
}

/**
 * Builds length guidance proportional to topic complexity.
 */
function getLengthGuidance(analysis) {
  if (analysis.complexity === "simple") {
    return {
      guidance:
        "This is a focused/definition query. Keep the notes concise, crystal-clear, and well-bounded (~450–800 words). Provide everything needed to master the exact query and nothing extraneous.",
      maxOutputTokens: 2048,
    };
  }
  if (analysis.complexity === "complex") {
    return {
      guidance:
        "This topic requires deeper structured coverage (~900–1500 words). Cover all directly essential aspects thoroughly without padding, repetition, or off-topic tangents.",
      maxOutputTokens: 3400,
    };
  }
  return {
    guidance:
      "This is a standard academic topic. Write moderately detailed, focused notes (~650–1100 words) with zero filler or unrelated subtopics.",
    maxOutputTokens: 2600,
  };
}

/**
 * Builds the complete prompt pair (system + user) and generation config for AI Notes.
 */
export function buildNotesPrompt({
  topic,
  subject = "General",
  difficulty = "intermediate",
  referenceContext = [],
}) {
  const analysis = analyzeTopicRequest(topic, subject);
  const structureGuide = getAdaptiveStructureGuide(analysis);
  const depthGuide = getDifficultyDepthGuide(difficulty, analysis.cleanTopic);
  const lengthSpec = getLengthGuidance(analysis);

  const hasRefs = Array.isArray(referenceContext) && referenceContext.length > 0;
  const referenceBlock = hasRefs
    ? `\nRELIABLE REFERENCE MATERIALS RETRIEVED FROM PROJECT:\n${referenceContext
        .map(
          (r, i) =>
            `[Ref ${i + 1}] ${r.sourceTitle || "Course Reference"}: ${String(r.snippet || "").trim()}`
        )
        .join("\n")}\nCompare definitions and key concepts against these retrieved materials for accuracy and completeness, reconcile differences cleanly without repetition, and cite only what was actually retrieved above.\n`
    : `\nREFERENCE NOTE: No external project reference materials were retrieved for this query. Do NOT claim that external sources or textbooks were compared, and do NOT invent citations.\n`;

  const userPrompt = `Generate focused, accurate study notes strictly for the student's exact request below.

Student Search Query (Primary Scope): "${analysis.cleanTopic}"
Subject Context: "${subject}"
Selected Difficulty Level: ${difficulty.toUpperCase()}

INTERNAL TOPIC-RELEVANCE FILTER (Perform silently; DO NOT print these checklist steps):
Before writing, silently verify:
1. What exactly is "${analysis.cleanTopic}"?
2. What is its direct, bounded scope?
3. Which core concepts are strictly essential to answer "${analysis.cleanTopic}"?
4. Which supporting points directly clarify "${analysis.cleanTopic}"?
5. Which advanced/adjacent concepts belong to the broader subject ("${subject}") rather than "${analysis.cleanTopic}" itself? -> EXCLUDE THEM.
6. What explanation depth matches ${difficulty.toUpperCase()} without expanding topic scope?

STRICT CONTENT RULES:
- Every heading, paragraph, example, formula, and Q&A item MUST pass: "Does this directly help the student understand '${analysis.cleanTopic}'?" If not, leave it out.
- Do NOT introduce unrelated advanced topics, formulas, proofs, or mathematical derivations unless directly required by "${analysis.cleanTopic}".
- Do NOT repeat the same explanation across multiple sections.
- In any Practice / Exam Questions & Answers section, ensure every question directly tests "${analysis.cleanTopic}" and every answer directly, accurately answers its question.

${depthGuide}

ADAPTIVE STRUCTURE GUIDANCE:
${structureGuide}

LENGTH CONTROL:
${lengthSpec.guidance}
${referenceBlock}
Start directly with the Markdown title \`# ${analysis.cleanTopic}\` followed by clean Markdown sections. Do not include any preamble or internal filter notes.`;

  return {
    system: NOTES_SYSTEM_POLICY,
    user: userPrompt,
    temperature: 0.25,
    maxOutputTokens: lengthSpec.maxOutputTokens,
    analysis,
    hasRefs,
  };
}

/**
 * Validates and refines generated Markdown notes locally (no extra API call) before display.
 * - Strips leaked internal validation/meta preambles
 * - Removes off-topic tangential advanced sections for introductory/definition queries
 * - Removes empty sections and exact duplicate paragraphs
 * - Strips hallucinated external source claims when no reference material was retrieved
 */
export function validateAndRefineGeneratedNotes(
  rawMarkdown,
  { topic, hasRefs = false } = {}
) {
  if (!rawMarkdown || typeof rawMarkdown !== "string") return "";

  let text = rawMarkdown.trim();

  // Strip surrounding markdown code fence if model wrapped the entire response
  text = text.replace(/^```(?:markdown|md)?\s*\n?/i, "").replace(/\n?```\s*$/i, "").trim();

  // Strip any accidental internal checklist preamble before first heading
  const firstHeadingIdx = text.search(/^#{1,2}\s+/m);
  if (firstHeadingIdx > 0) {
    const beforeHeading = text.slice(0, firstHeadingIdx);
    if (
      /topic-relevance|internal validation|checklist|let['’]?s analyze|here are the/i.test(
        beforeHeading
      )
    ) {
      text = text.slice(firstHeadingIdx).trim();
    }
  }

  const cleanTopic = String(topic || "").trim();
  const lowerTopic = cleanTopic.toLowerCase();
  const isIntroQuery =
    /^(what\s+is|what\s+are|define|definition\s+of|meaning\s+of|introduction\s+to|overview\s+of|basics?\s+of)\b/i.test(
      cleanTopic
    );

  // Split into top-level sections by "## " headings while preserving "# Title" header
  const lines = text.split(/\r?\n/);
  const headerLines = [];
  const sections = [];
  let currentSection = null;

  for (const line of lines) {
    if (/^##\s+/.test(line)) {
      if (currentSection) sections.push(currentSection);
      currentSection = { heading: line, bodyLines: [] };
    } else if (!currentSection) {
      headerLines.push(line);
    } else {
      currentSection.bodyLines.push(line);
    }
  }
  if (currentSection) sections.push(currentSection);

  const seenHeadings = new Set();
  const seenParagraphs = new Set();

  const filteredSections = sections.filter((sec) => {
    const headingText = sec.heading.replace(/^##\s+/, "").trim();
    const lowerHeading = headingText.toLowerCase();

    // Remove leaked internal filter/validation headings
    if (
      /^(internal\s+)?(topic[- ]relevance|validation\s+step|scope\s+check)/i.test(
        headingText
      )
    ) {
      return false;
    }

    // Deduplicate identical headings
    const normalizedHeadingKey = lowerHeading.replace(/^\d+[\.\)]\s*/, "").trim();
    if (seenHeadings.has(normalizedHeadingKey)) {
      return false;
    }
    seenHeadings.add(normalizedHeadingKey);

    // For introductory/definition queries, prune standalone tangential ML math/optimization sections
    // ONLY when the user did NOT ask for those concepts.
    if (isIntroQuery) {
      for (const tangent of TANGENTIAL_ML_MATH_TOPICS) {
        if (lowerHeading.includes(tangent) && !lowerTopic.includes(tangent)) {
          return false;
        }
      }
    }

    // Clean body lines: remove fabricated "Source compared" lines if no refs were retrieved
    const cleanedBody = sec.bodyLines.filter((l) => {
      if (
        !hasRefs &&
        /compared\s+with\s+(external|retrieved)\s+(sources|reference\s+materials)/i.test(l)
      ) {
        return false;
      }
      return true;
    });

    // Deduplicate identical non-trivial paragraphs across sections
    const rawBody = cleanedBody.join("\n").trim();
    if (!rawBody) return false;

    const paragraphs = rawBody.split(/\n{2,}/).filter((p) => {
      const norm = p.trim().toLowerCase().replace(/\s+/g, " ");
      if (norm.length > 60) {
        if (seenParagraphs.has(norm)) return false;
        seenParagraphs.add(norm);
      }
      return true;
    });

    sec.bodyLines = paragraphs.join("\n\n").split("\n");
    return paragraphs.length > 0;
  });

  let headerText = headerLines.join("\n").trim();
  if (!/^#\s+/.test(headerText) && cleanTopic) {
    headerText = headerText ? `# ${cleanTopic}\n\n${headerText}` : `# ${cleanTopic}`;
  }

  const rebuilt = [
    headerText,
    ...filteredSections.map((s) => `${s.heading}\n${s.bodyLines.join("\n").trim()}`),
  ]
    .filter(Boolean)
    .join("\n\n")
    .trim();

  return rebuilt || text;
}
