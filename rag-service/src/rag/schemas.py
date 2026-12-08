from __future__ import annotations

from typing import Literal, Optional
from pydantic import BaseModel, Field


BlockType = Literal[
    "heading",
    "paragraph",
    "bullets",
    "numbered",
    "code",
    "definition",
    "callout",
    "diagram",
    "image",
    "table",
]

DifficultyLevel = Literal["Beginner", "Intermediate", "Advanced"]
NotesDepth = Literal["comprehensive", "standard"]
QuestionCategory = Literal["short", "conceptual", "application", "long"]


class NoteBlock(BaseModel):
    type: BlockType
    level: Optional[int] = Field(default=None, description="Heading level 2 or 3 when type='heading'.")
    text: Optional[str] = Field(default=None, description="Main text content for heading, paragraph, code, definition, or callout.")
    language: Optional[str] = Field(default=None, description="Programming/query language when type='code' (e.g., sql, c, python).")
    expectedOutput: Optional[str] = Field(default=None, description="Expected execution output when type='code'.")
    formalDefinition: Optional[str] = Field(default=None, description="Technically accurate definition when type='definition'.")
    variant: Optional[str] = Field(default=None, description="Callout style: 'exam', 'warning', 'tip', or 'source' when type='callout'.")
    items: Optional[list[str]] = Field(default=None, description="List items for bullets, numbered, definition keywords, or callout points.")
    title: Optional[str] = Field(default=None, description="Short title or term for diagram, image, code, definition, callout, or table.")
    mermaid: Optional[str] = Field(default=None, description="Valid Mermaid source code when type='diagram'.")
    prompt: Optional[str] = Field(default=None, description="Detailed illustration prompt when type='image'.")
    caption: Optional[str] = Field(default=None, description="Descriptive caption when type='diagram', 'image', or 'code'.")
    explanation: Optional[str] = Field(default=None, description="Technical explanation below diagram when type='diagram'.")
    headers: Optional[list[str]] = Field(default=None, description="Column headers when type='table'.")
    rows: Optional[list[list[str]]] = Field(default=None, description="Table rows when type='table'.")
    imageUrl: Optional[str] = Field(default=None, description="Populated by server after image generation.")
    mimeType: Optional[str] = Field(default=None, description="Populated by server after image generation.")
    visualStatus: Optional[str] = Field(default=None, description="ready | failed | skipped")
    visualError: Optional[str] = Field(default=None, description="Error message if visual generation failed.")


class ExamPointsSection(BaseModel):
    importantDefinitions: list[str] = Field(default_factory=list)
    keyTechnicalPoints: list[str] = Field(default_factory=list)
    frequentlyAskedQuestions: list[str] = Field(default_factory=list)
    shortAnswerPointers: list[str] = Field(default_factory=list)
    longAnswerPointers: list[str] = Field(default_factory=list)
    importantDifferences: list[str] = Field(default_factory=list)


class QuickRevisionSection(BaseModel):
    keywords: list[str] = Field(default_factory=list)
    keyPoints: list[str] = Field(default_factory=list)
    summary: str = ""
    formulasOrSyntax: list[str] = Field(default_factory=list)


class PracticeQuestionItem(BaseModel):
    category: QuestionCategory
    question: str
    answer: str
    explanation: str


class ChapterPlan(BaseModel):
    chapterNumber: int
    title: str
    sectionKind: str = Field(
        default="subtopic",
        description="One of: introduction_definition, subtopic, working_architecture, advantages_applications, comparison",
    )
    focus: str = Field(description="Exact concepts, mechanisms, syntax, derivations, and edge cases this section must cover.")
    subtopics: list[str] = Field(description="3 to 6 specific subheadings to cover in full academic depth.")
    needsDiagram: bool = Field(
        description="True ONLY if a Mermaid flowchart/architecture/sequence/ER/state/block diagram genuinely clarifies understanding."
    )
    diagramReason: Optional[str] = Field(
        default=None, description="If needsDiagram=true, what specific mechanism or flow the diagram clarifies."
    )
    needsImage: bool = Field(
        description="True ONLY if a conceptual/structural textbook illustration genuinely aids intuition."
    )
    imageReason: Optional[str] = Field(
        default=None, description="If needsImage=true, what visual concept the illustration depicts."
    )


class TextbookOutlinePayload(BaseModel):
    title: str = Field(description="Comprehensive academic title strictly matching the requested topic.")
    level: DifficultyLevel
    subjectCategory: str = Field(
        description="Classified domain: programming | computer_science | mathematics | electronics | theory"
    )
    overview: str = Field(description="Clear student-friendly topic introduction (what it is, why important, where used).")
    ragNotice: Optional[str] = Field(
        default=None,
        description="Transparent notice distinguishing verified knowledge base content vs general academic explanation or source gaps.",
    )
    chapters: list[ChapterPlan] = Field(
        description="8 to 11 logically ordered sections covering Topic Introduction & Definition, In-Depth Subtopics with inline examples, Working Principle/Architecture, Advantages/Disadvantages, Applications, and Comparisons."
    )
    examPoints: ExamPointsSection
    quickRevision: QuickRevisionSection
    practiceQuestions: list[PracticeQuestionItem] = Field(
        description="Exactly 15 practice questions: 5 short, 5 conceptual, 3 application, 2 long, each with answer & explanation."
    )
    keyPoints: list[str] = Field(description="5 to 10 high-value key revision points.")
    conclusion: str = Field(description="Clear concluding synthesis.")


class ChapterContentPayload(BaseModel):
    blocks: list[NoteBlock] = Field(
        description="Rich blocks for this single section: level=2 heading, level=3 subheadings, simple explanations, definition blocks, inline simple+practical+technical examples with expectedOutput, comparison tables, and visuals ONLY if planned."
    )


class StudyFinishPayload(BaseModel):
    examPoints: ExamPointsSection
    quickRevision: QuickRevisionSection
    practiceQuestions: list[PracticeQuestionItem] = Field(
        description="Exactly 15 practice questions: 5 short, 5 conceptual, 3 application, 2 long, each with answer & explanation."
    )


class SmartNotesPayload(BaseModel):
    title: str = Field(description="Clear academic title strictly matching the topic.")
    level: DifficultyLevel
    subjectCategory: Optional[str] = Field(default=None)
    overview: str = Field(description="Clear topic introduction explaining what it means, why it matters, and where it is used.")
    ragNotice: Optional[str] = Field(
        default=None,
        description="Note distinguishing verified retrieved knowledge base material from general academic explanation or insufficient sources.",
    )
    blocks: list[NoteBlock] = Field(
        description="Ordered document blocks mixing headings, definition, paragraphs, inline examples, code, callouts, tables, diagrams, and images."
    )
    examPoints: Optional[ExamPointsSection] = None
    quickRevision: Optional[QuickRevisionSection] = None
    practiceQuestions: Optional[list[PracticeQuestionItem]] = None
    keyPoints: list[str] = Field(description="5 to 10 concise key points for quick revision.")
    conclusion: str = Field(description="Brief concluding summary paragraph.")
    modelUsed: Optional[str] = Field(default=None, description="Populated by server with the Gemini model used.")


class DiagramRegenPayload(BaseModel):
    title: str
    mermaid: str
    caption: str
    explanation: str


class GenerateNotesRequest(BaseModel):
    topic: str = Field(min_length=2, max_length=300)
    subject: str = Field(default="General", max_length=120)
    unit: str = Field(default="", max_length=120)
    level: DifficultyLevel = "Beginner"
    difficulty: Optional[str] = Field(
        default=None,
        description="Optional alias for level (beginner, intermediate, advanced).",
    )
    depth: NotesDepth = "comprehensive"
    textModel: Optional[str] = Field(default=None, max_length=80)
    strictRag: bool = Field(
        default=False,
        description="If true, restrict notes strictly to retrieved docs and report gaps instead of filling from general knowledge.",
    )
    includeDiagrams: bool = True
    includeImages: bool = True


class RagRetrieveRequest(BaseModel):
    topic: str = Field(min_length=1, max_length=300)
    query: Optional[str] = Field(default=None, max_length=300)
    k: int = Field(default=6, ge=1, le=20)


class UpdateNoteRequest(BaseModel):
    title: Optional[str] = None
    subject: Optional[str] = None
    unit: Optional[str] = None
    overview: Optional[str] = None
    blocks: Optional[list[NoteBlock]] = None
    examPoints: Optional[ExamPointsSection] = None
    quickRevision: Optional[QuickRevisionSection] = None
    practiceQuestions: Optional[list[PracticeQuestionItem]] = None
    keyPoints: Optional[list[str]] = None
    conclusion: Optional[str] = None


class RegenerateSectionRequest(BaseModel):
    sectionIndex: int = Field(ge=0)
    instruction: Optional[str] = Field(default=None, max_length=400)
