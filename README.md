<<<<<<< HEAD
# Learn Weave: An Actionable Learning Analytics System for Supporting Student Study-Planning Decisions

> **Research Focus:** Investigating whether understandable, contextualized, and actionable learning analytics feedback can help students interpret personal study analytics and convert that information into appropriate study-planning decisions.

---

## 1. Research Problem & Motivation

Students increasingly have access to large volumes of personal study-performance data through learning analytics dashboards (e.g., total hours, subject distributions, session counts, streaks). However, in educational technology research, an established challenge is the **interpretation-to-action gap**:

> *“Students can access large amounts of study-performance data through learning analytics dashboards, but it is not always clear how effectively they interpret this information and convert it into appropriate study-planning actions.”*

### The Scientific Flow
Rather than functioning as a passive study timer, **Learn Weave** investigates and operationalizes this closed-loop decision-support workflow:

```
[Study Data Collection]
        │
        ▼
[Analytics Engine] (Aggregation, reference frames, distributions)
        │
        ▼
[Interpretation Layer] (Natural-language explanation: What does this mean?)
        │
        ▼
[Contextual Framing] (Actual vs. Goal, Course vs. Course, Week vs. Week)
        │
        ▼
[Study Decision Support] ("What should I focus on?")
        │
        ▼
[Recommended Action] (Transparent rule-based suggestion + Explain Why rationale)
        │
        ▼
[Student Study Action] (Acceptance, scheduled execution, or dismissal)
        │
        ▼
[Empirical Feedback & Outcome] (New study session → updated analytics)
```

### Research Positioning & Novelty
- **What is NOT claimed as new:** We do *not* claim that study trackers, dashboards, learning analytics, or recommendations are novel technologies. They are well-established across higher education and productivity research.
- **Where the Novelty Lies:** The novelty of Learn Weave is the **systematic evaluation of how understandable and actionable personal study analytics are for students**, specifically comparing raw statistical dashboards (**Mode A**) against an explainable interpretation and decision-support layer (**Mode B**).

---

## 2. Existing System vs. Proposed Learn Weave System

| Dimension | Existing Study Trackers | Proposed Learn Weave System |
| :--- | :--- | :--- |
| **Data Presentation** | Raw numbers, dials, uninterpreted charts | 4-Part Structure: Data, Interpretation, Context, Action |
| **Cognitive Load** | High; student must independently infer meaning | Low; plain-English contextual explanations |
| **Decision Support** | Absent; student decides without guidance | "What should I focus on?" prioritized deficit detection |
| **Recommendation Engine** | Opaque heuristic or non-existent | Fully transparent rule-based engine with verifiable triggers |
| **Explainability** | None | Explains **Recommendation**, **Reason**, and **Grounding Evidence** |
| **Evaluation Capability** | None | Integrated experimental tasks testing interpretation accuracy & decision latency |

---

## 3. System Architecture

```
┌────────────────────────────────────────────────────────────────────────┐
│                          Learn Weave Client UI                         │
│                                                                        │
│  [Dashboard]  [Timer]  [Subjects]  [Analytics]  [Reports]  [Goals]    │
│  [Recommendations]   [Next Study Action]   [Research Evaluation]       │
└──────────────────┬─────────────────────────────────┬───────────────────┘
                   │                                 │
                   ▼                                 ▼
┌──────────────────────────────────────┐  ┌──────────────────────────────┐
│       Analytics Engine               │  │   Interpretation Layer       │
│  - Daily / Weekly aggregates         │  │   - Plain-English translations│
│  - Subject distributions & targets   │  │   - Milestone assessments    │
│  - Week-over-week trends             │  │   - Consistency indicators   │
└──────────────────┬───────────────────┘  └──────────────┬───────────────┘
                   │                                     │
                   └──────────────────┬──────────────────┘
                                      ▼
┌────────────────────────────────────────────────────────────────────────┐
│                 Rule-Based Recommendation Engine                       │
│  - Rule 1: Subject Target Shortfall                                    │
│  - Rule 2: Overall Goal Pacing Deficit                                 │
│  - Rule 3: Session Dispersion / Anti-Cramming                          │
│  - Rule 4: Dormant Subject Reactivation                                │
│  - Rule 5: Goal Milestone Encouragement                                │
│  - Rule 6: Target Mastery Maintenance                                  │
│  - Rule 7: Negative Momentum Detection                                 │
└─────────────────────────────────────┬──────────────────────────────────┘
                                      │
                                      ▼
┌────────────────────────────────────────────────────────────────────────┐
│                   Research Evaluation Protocol                         │
│  - Between / Within-Subjects Comparison (Mode A vs Mode B)             │
│  - Timed tasks (Latency & Interpretation Accuracy)                     │
│  - Recommendation Acceptance & Completion Rate Tracking                │
│  - System Usability Scale (SUS) & Feedback Repository                  │
└─────────────────────────────────────┬──────────────────────────────────┘
                                      │
                                      ▼
┌────────────────────────────────────────────────────────────────────────┐
│          Learn Weave Data Store (7 Core Research Models)               │
│  Student | Subject | StudySession | StudyGoal | Recommendation |       │
│  Evaluation | Feedback                                                 │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 4. Key Application Modules & Pages

1. **Dashboard (`/dashboard` & `/`)**:
   - **Today's Summary:** Today's study time, daily goal, completion percentage, remaining study time, session count, current streak.
   - **Weekly Overview:** Total weekly study time, weekly goal, goal completion, daily study distribution chart, comparison with previous week.
   - **Subject-Wise Analytics:** Table/cards with target completion, status badges, week change, and last studied date.
   - **Interpretation Layer:** 4-box breakdowns (Data, Interpretation, Context, Action).
   - **What Should I Focus On?:** Dynamic subject prioritization.
   - **My Next Study Action:** Immediate next study step with "Add to Study Plan" and "Start Timer" buttons.
2. **Study Timer (`/study`)**:
   - Real-time deep work stopwatch with subject switching, pause, resume, and auto-saving.
   - Manual session logger for offline sessions.
   - Complete historical session logs.
3. **Subject Management (`/subjects`)**:
   - Add, edit, delete subjects with custom colors, codes, and weekly target hours.
4. **Study Analytics (`/analytics`)**:
   - Multi-dimensional visual analytics: Subject Distribution Pie Chart, Weekly Daily Bar Chart, KPI progress cards, and interpretation explanations.
5. **Study Reports (`/reports`)**:
   - Daily, weekly, monthly summaries, subject rankings, recommendation audit trail.
   - Single-click export to **Excel (`.xlsx`)** and **PDF (`.pdf`)**.
6. **Study Goals (`/goals`)**:
   - Target calibration for daily goal hours and weekly goal hours.
7. **Recommendations (`/recommendations`)**:
   - Filterable recommendation feed (All, Pending, Accepted, Completed, Dismissed).
   - Detailed Explain Why breakdown and rule specification reference.
8. **My Next Action (`/next-action`)**:
   - Dedicated workspace for immediate decision execution and active study queue management.
9. **Research Evaluation Module (`/evaluation`)**:
   - Mode A (Standard) vs. Mode B (Actionable) treatment condition switcher.
   - 5 interactive timed tasks measuring student comprehension accuracy and response latency.
   - Real-time empirical Research Metrics dashboard (Interpretation accuracy, decision accuracy, response latency, adoption rate, usability).
10. **Settings (`/settings`)**:
    - Student profile parameters, research configuration, and complete JSON dataset export.

---

## 5. Transparent Rule-Based Recommendation Algorithms

In strict adherence to research integrity, **Learn Weave does NOT use fake AI or simulated black-box predictions**. Recommendations are generated via explicit, deterministic rules:

### Rule 1: Subject Target Shortfall
$$\text{IF } \frac{\text{SubjectHours}}{\text{SubjectTarget}} < 0.70 \implies \text{Recommend allocating additional focused time to subject.}$$
- **Reason:** Subject is currently $X$ hours below its weekly target.
- **Evidence:** $\text{Current: } A\text{h} \mid \text{Target: } B\text{h} \mid \text{Remaining: } C\text{h}$.

### Rule 2: Overall Weekly Goal Behind Schedule
$$\text{IF } \frac{\text{WeeklyHours}}{\text{WeeklyTarget}} < 0.70 \text{ AND RemainingHours} > 3.0 \implies \text{Recommend increasing daily study pace.}$$
- **Reason:** Student has completed $P\%$ of weekly goal with remaining days in period.

### Rule 3: Session Dispersion & Anti-Cramming
$$\text{IF } \text{ActiveDays} \le 2 \text{ AND WeeklyHours} \ge 5.0 \implies \text{Recommend distributing sessions across 4+ days.}$$
- **Reason:** Cramming large blocks into few days reduces cognitive retention.

### Rule 4: Dormant Subject Reactivation
$$\text{IF } \text{SubjectHours} = 0 \text{ in current week} \implies \text{Prompt 45-minute introductory session.}$$
- **Reason:** Subject has received zero study time this week.

### Rule 5: Goal Milestone Near Completion
$$\text{IF } 0.80 \le \frac{\text{WeeklyHours}}{\text{WeeklyTarget}} < 1.00 \implies \text{Recommend finishing block to reach 100\%.}$$

### Rule 6: Goal Mastery Maintenance
$$\text{IF } \frac{\text{WeeklyHours}}{\text{WeeklyTarget}} \ge 1.00 \implies \text{Recommend light active-recall revision without over-exhaustion.}$$

### Rule 7: Negative Momentum Detection
$$\text{IF } \text{WeeklyHours} < (\text{PrevWeeklyHours} \times 0.70) \implies \text{Notify student of momentum drop and prompt 30-min recovery session.}$$

---

## 6. Experimental Evaluation Methodology

### Evaluation Protocol
Participants are tested under two experimental modes:
- **Mode A (Control — Standard Analytics):** Only raw figures, charts, and statistics are displayed.
- **Mode B (Treatment — Actionable Analytics):** The full Interpretation Layer, contextual reference frames, and rule-based recommendations are active.

### Predefined Evaluation Task Battery
1. **Task 1 (Subject Attention):** *"Which subject needs more attention based on your current study data?"*
2. **Task 2 (Goal Gap):** *"How many study hours remain to reach your weekly goal?"*
3. **Task 3 (Prioritization Decision):** *"Which subject should you prioritize studying tomorrow to maintain balanced progress?"*
4. **Task 4 (Temporal Trend):** *"Is your total study time improving or declining compared with the previous week?"*
5. **Task 5 (Recommendation Rationale):** *"What is the primary reason the system generated this recommendation?"*

### Recorded Experimental Metrics
- **Interpretation Accuracy (%):** Percentage of correctly answered comprehension questions.
- **Decision Accuracy (%):** Percentage of appropriate study-planning decisions.
- **Decision Latency (seconds):** Precise millisecond response latency taken to interpret data and answer.
- **Recommendation Acceptance Rate (%):** Proportion of recommendations accepted into the study plan.
- **Recommendation Completion Rate (%):** Proportion of accepted recommendations actually completed.
- **User Satisfaction & Usability:** 5-point Likert scale on usefulness, clarity, and System Usability Scale (SUS).

*(Note: In accordance with research integrity, all metrics are initially labeled **"No empirical data recorded yet"** until actual student testing is executed.)*

---

## 7. Data Models (Schema Definition)

The system defines 7 core data models adhering to the research specification:

1. **Student:** `{ id, name, email, studyGoal, semester, institution }`
2. **Subject:** `{ id, name, weeklyTarget, color, code, description }`
3. **StudySession:** `{ id, subjectId, subjectName, startTime, endTime, duration, date, notes }`
4. **StudyGoal:** `{ id, period: 'daily' | 'weekly', targetHours, completedHours }`
5. **Recommendation:** `{ id, subjectId, subjectName, recommendation, reason, evidence, recommendedDuration, status: 'pending'|'accepted'|'completed'|'dismissed', ruleName, createdAt, completedAt }`
6. **Evaluation:** `{ id, taskId, taskQuestion, selectedAnswer, correctAnswer, isCorrect, responseTimeMs, mode: 'standard'|'actionable', timestamp }`
7. **Feedback:** `{ id, recommendationId, subjectName, usefulnessRating, clarityRating, comment, timestamp }`

---

## 8. Technology Stack & Installation

- **Frontend:** React 19, Vite, Tailwind CSS, Chart.js & react-chartjs-2, jsPDF, XLSX.
- **State & Storage:** LocalStorage-backed reactive event store (`studySenseStore` / Learn Weave Store) with fallback to Express / MongoDB backend.
- **Desktop/Widget Support:** Standalone floating timer widget accessible via `/widget` or Electron.

### How to Run Locally

```bash
# 1. Clone repository / navigate to project root
cd student-assistant-ai

# 2. Run client in development mode
cd client
npm run dev

# 3. Build production bundle
npm run build
```

The application opens at `http://localhost:5173` (or port specified by Vite).

---

## 9. Limitations & Future Work

- **Static Rule Thresholds:** Initial recommendation thresholds (e.g. 70% deficit) are fixed; future research can introduce adaptive thresholds tuned to personal student exam schedules.
- **Sample Size:** Longitudinal trials across multiple university cohorts are required to quantify statistical significance between Mode A and Mode B.
- **Multimodal Feedback:** Future work can explore auditory summaries or LMS (Canvas / Moodle) integration for automated assignment deadline incorporation.

---

## 10. Research Integrity Declaration
This project strictly avoids fabricated data, fake AI claims, or pseudo-scientific performance claims. The empirical evaluation module is configured to collect genuine human participant data for educational research.
=======
# Learn-view
>>>>>>> 985c6e1259cd9fae1228c9d95cf6d30fae8cae3a
