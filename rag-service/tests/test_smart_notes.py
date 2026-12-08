from __future__ import annotations

import base64
import json
import os
import shutil
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

from fastapi.testclient import TestClient

from src.rag import app as app_module
from src.rag.diagram_service import validate_mermaid
from src.rag.image_service import generate_educational_image
from src.rag.retriever import RagRetriever
from src.rag.schemas import (
    ChapterContentPayload,
    ChapterPlan,
    ExamPointsSection,
    PracticeQuestionItem,
    QuickRevisionSection,
    SmartNotesPayload,
    TextbookOutlinePayload,
)


SAMPLE_PNG_B64 = base64.b64encode(
    b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
    b"\x08\x06\x00\x00\x00\x1f\x15c4\x00\x00\x00\nIDATx\x9cc\x00\x01\x00"
    b"\x00\x05\x00\x01\r\n-\xb4\x00\x00\x00\x00IEND\xaeB`\x82"
).decode("ascii")


def _sample_questions() -> list[PracticeQuestionItem]:
    return (
        [PracticeQuestionItem(category="short", question=f"Short Q{i}", answer="Ans", explanation="Exp") for i in range(1, 6)]
        + [PracticeQuestionItem(category="conceptual", question=f"Concept Q{i}", answer="Ans", explanation="Exp") for i in range(1, 6)]
        + [PracticeQuestionItem(category="application", question=f"App Q{i}", answer="Ans", explanation="Exp") for i in range(1, 4)]
        + [PracticeQuestionItem(category="long", question=f"Long Q{i}", answer="Ans", explanation="Exp") for i in range(1, 3)]
    )


def _sample_notes_json(topic: str = "Operators in C") -> str:
    payload = SmartNotesPayload(
        title=f"Study Notes: {topic}",
        level="Beginner",
        overview="Structured academic notes covering operators and type conversion.",
        ragNotice=None,
        blocks=[
            {"type": "heading", "level": 2, "text": "Introduction"},
            {"type": "paragraph", "text": "Operators perform arithmetic, relational, and logical operations on operands."},
            {
                "type": "image",
                "title": "Expression Evaluation Concept",
                "prompt": "Clean textbook illustration of operands entering an ALU operator block",
                "caption": "Figure: Conceptual operand and operator processing",
            },
            {"type": "heading", "level": 2, "text": "Working Flow"},
            {"type": "paragraph", "text": "Binary operators evaluate left and right operands before producing a result."},
            {
                "type": "diagram",
                "title": "Operator Classification",
                "mermaid": "flowchart TD\\n  A[\"Operators\"] --> B[\"Arithmetic (+, -, *, /)\"]\\n  A --> C[\"Relational (<, >, ==)\"]",
                "caption": "Classification of C operators",
                "explanation": "Shows how operators group into arithmetic and relational families.",
            },
            {
                "type": "table",
                "headers": ["Operator", "Category", "Example"],
                "rows": [["+", "Arithmetic", "a + b"], ["==", "Equality", "a == b"]],
            },
        ],
        examPoints=ExamPointsSection(
            importantDefinitions=["Operator: A symbol instructing the compiler to perform an operation."],
            keyTechnicalPoints=["Modulus (%) operates only on integers."],
        ),
        quickRevision=QuickRevisionSection(
            keywords=["Operator", "Operand", "Modulus"],
            keyPoints=["Modulus (%) applies only to integer operands."],
            summary="Operators combine operands into expressions.",
        ),
        practiceQuestions=_sample_questions(),
        keyPoints=["Modulus (%) applies only to integer operands.", "Relational operators evaluate to 1 or 0 in C."],
        conclusion="Operators and type casting form the core of C expressions.",
    )
    return payload.model_dump_json()


class SmartNotesTests(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = Path(tempfile.mkdtemp(prefix="rag_test_"))
        self.orig_notes_dir = app_module.storage_notes_dir if hasattr(app_module, "storage_notes_dir") else None
        self.notes_patch = patch("src.rag.storage.NOTES_DIR", self.tmp / "notes")
        self.gen_storage_patch = patch("src.rag.storage.GENERATED_DIR", self.tmp / "generated")
        self.gen_image_patch = patch("src.rag.image_service.GENERATED_DIR", self.tmp / "generated")
        self.notes_patch.start()
        self.gen_storage_patch.start()
        self.gen_image_patch.start()

        # Re-point default arg of generate_educational_image via wrapper or patch
        self.client = TestClient(app_module.app)

    def tearDown(self) -> None:
        self.notes_patch.stop()
        self.gen_storage_patch.stop()
        self.gen_image_patch.stop()
        shutil.rmtree(self.tmp, ignore_errors=True)

    def test_retriever_chunks_and_retrieves_handbook(self) -> None:
        retriever = RagRetriever(docs_dir="docs")
        count = retriever.index_documents()
        self.assertGreater(count, 10)

        results = retriever.retrieve("Arithmetic operators modulus in C", k=3)
        self.assertEqual(len(results), 3)
        combined = "\n".join(r.text for r in results)
        self.assertIn("Arithmetic", combined)

        coverage_c = retriever.assess_coverage("Arithmetic operators in C", results)
        self.assertIn(coverage_c, {"strong", "partial"})

        unrelated = retriever.retrieve("Photosynthesis in chloroplasts", k=3)
        coverage_bio = retriever.assess_coverage("Photosynthesis in chloroplasts", unrelated)
        self.assertEqual(coverage_bio, "insufficient")
        self.assertEqual(retriever.filter_relevant_chunks("Photosynthesis in chloroplasts", unrelated, coverage_bio), [])

    def test_validate_mermaid(self) -> None:
        cleaned = validate_mermaid("```mermaid\nflowchart TD\\n A-->B\n```")
        self.assertTrue(cleaned.startswith("flowchart TD"))
        self.assertIn("\n", cleaned)

        sanitized = validate_mermaid(
            'flowchart LR\n  A[Primary (V1)] -->|Power Factor Angle (theta2)| B["Secondary Terminal V2"],\n'
        )
        self.assertIn('A["Primary (V1)"]', sanitized)
        self.assertIn('|"Power Factor Angle (theta2)"|', sanitized)
        self.assertFalse(sanitized.rstrip().endswith(","))

        with self.assertRaises(ValueError):
            validate_mermaid("invalidDiagram\nA-->B")

        with self.assertRaises(ValueError):
            validate_mermaid("flowchart TD\nA[<script>alert(1)</script>]-->B")

    def test_health_and_ui_routes(self) -> None:
        home = self.client.get("/")
        self.assertEqual(home.status_code, 200)
        self.assertIn("AI Smart Notes", home.text)

        health = self.client.get("/api/health")
        self.assertEqual(health.status_code, 200)
        data = health.json()
        self.assertEqual(data["status"], "ok")
        self.assertGreater(data["indexedChunks"], 0)

    def test_generate_update_regen_and_delete_note(self) -> None:
        class FakeInteractions:
            def create(self, *, model, input, **kwargs):
                if model == "gemini-nano-banana-2.1":
                    return SimpleNamespace(
                        id="img_1",
                        output_image=SimpleNamespace(data=SAMPLE_PNG_B64, mime_type="image/png"),
                    )
                if "technical diagram author" in input:
                    return SimpleNamespace(
                        id="diag_1",
                        output_text=json.dumps(
                            {
                                "title": "Updated Operator Flow",
                                "mermaid": "flowchart LR\n  Input --> ALU --> Output",
                                "caption": "Updated caption",
                                "explanation": "Updated explanation",
                            }
                        ),
                    )
                return SimpleNamespace(id="txt_1", output_text=_sample_notes_json())

        fake_client = SimpleNamespace(interactions=FakeInteractions())

        with (
            patch.dict(os.environ, {"GEMINI_API_KEY": "test-key"}),
            patch("src.rag.notes_service.genai.Client", return_value=fake_client),
            patch("src.rag.diagram_service.build_client", return_value=fake_client),
            patch("src.rag.notes_service.generate_educational_image") as mock_img,
            patch("src.rag.app.generate_educational_image") as mock_regen_img,
        ):
            img_path = self.tmp / "generated" / "mock1.png"
            img_path.parent.mkdir(parents=True, exist_ok=True)
            img_path.write_bytes(base64.b64decode(SAMPLE_PNG_B64))
            mock_img.return_value = {
                "imageUrl": "/generated/notes/mock1.png",
                "mimeType": "image/png",
                "filename": "mock1.png",
            }
            mock_regen_img.return_value = {
                "imageUrl": "/generated/notes/mock2.png",
                "mimeType": "image/png",
                "filename": "mock2.png",
            }

            resp = self.client.post(
                "/api/notes/generate",
                json={"topic": "Operators in C", "subject": "C Programming", "level": "Beginner", "depth": "standard"},
            )
            self.assertEqual(resp.status_code, 200, resp.text)
            body = resp.json()
            self.assertTrue(body["success"])
            note = body["data"]
            note_id = note["id"]

            # Verify inline ordering: image is at index 2, diagram is at index 5
            self.assertEqual(note["blocks"][2]["type"], "image")
            self.assertEqual(note["blocks"][2]["visualStatus"], "ready")
            self.assertEqual(note["blocks"][5]["type"], "diagram")
            self.assertEqual(note["blocks"][5]["visualStatus"], "ready")

            # List & fetch saved note
            listed = self.client.get("/api/notes").json()
            self.assertEqual(len(listed["data"]), 1)

            fetched = self.client.get(f"/api/notes/{note_id}").json()
            self.assertEqual(fetched["data"]["title"], "Study Notes: Operators in C")

            # Update note text
            upd = self.client.put(
                f"/api/notes/{note_id}",
                json={"title": "Edited Operators Notes"},
            )
            self.assertEqual(upd.status_code, 200)
            self.assertEqual(upd.json()["data"]["title"], "Edited Operators Notes")

            # Regenerate single diagram
            regen_d = self.client.post(
                f"/api/notes/{note_id}/regenerate-diagram",
                json={"blockIndex": 5},
            )
            self.assertEqual(regen_d.status_code, 200)
            self.assertIn("ALU", regen_d.json()["block"]["mermaid"])

            # Regenerate single image
            regen_i = self.client.post(
                f"/api/notes/{note_id}/regenerate-image",
                json={"blockIndex": 2},
            )
            self.assertEqual(regen_i.status_code, 200)
            self.assertEqual(regen_i.json()["block"]["imageUrl"], "/generated/notes/mock2.png")

            # Regenerate single section
            regen_sec = self.client.post(
                f"/api/notes/{note_id}/regenerate-section",
                json={"sectionIndex": 0, "instruction": "Add clearer C operator example"},
            )
            self.assertEqual(regen_sec.status_code, 200)
            self.assertEqual(regen_sec.json()["data"]["blocks"][0]["type"], "heading")

            # Delete note
            deleted = self.client.delete(f"/api/notes/{note_id}")
            self.assertEqual(deleted.status_code, 200)
            self.assertEqual(self.client.get(f"/api/notes/{note_id}").status_code, 404)

    def test_image_failure_preserves_text_and_diagrams(self) -> None:
        class FakeInteractions:
            def create(self, *, model, input, **kwargs):
                return SimpleNamespace(id="txt_2", output_text=_sample_notes_json("Binary Search"))

        fake_client = SimpleNamespace(interactions=FakeInteractions())

        with (
            patch.dict(os.environ, {"GEMINI_API_KEY": "test-key"}),
            patch("src.rag.notes_service.genai.Client", return_value=fake_client),
            patch("src.rag.notes_service.generate_educational_image", side_effect=RuntimeError("Quota exceeded")),
        ):
            resp = self.client.post(
                "/api/notes/generate",
                json={"topic": "Binary Search Algorithm", "subject": "DSA", "level": "Intermediate", "depth": "standard"},
            )
            self.assertEqual(resp.status_code, 200)
            note = resp.json()["data"]
            self.assertEqual(note["blocks"][2]["type"], "image")
            self.assertEqual(note["blocks"][2]["visualStatus"], "failed")
            self.assertIn("Quota exceeded", note["blocks"][2]["visualError"])
            self.assertEqual(note["blocks"][5]["type"], "diagram")
            self.assertEqual(note["blocks"][5]["visualStatus"], "ready")

    def test_generate_stream_sse_and_doc_upload(self) -> None:
        class FakeInteractions:
            def create(self, *, model, input, **kwargs):
                return SimpleNamespace(id="txt_stream", output_text=_sample_notes_json("Looping"))

        fake_client = SimpleNamespace(interactions=FakeInteractions())

        with (
            patch.dict(os.environ, {"GEMINI_API_KEY": "test-key"}),
            patch("src.rag.notes_service.genai.Client", return_value=fake_client),
            patch("src.rag.notes_service.generate_educational_image") as mock_img,
        ):
            mock_img.return_value = {
                "imageUrl": "/generated/notes/stream_mock.png",
                "mimeType": "image/png",
                "filename": "stream_mock.png",
            }
            resp = self.client.post(
                "/api/notes/generate-stream",
                json={"topic": "Looping in C", "subject": "C Programming", "level": "Beginner", "depth": "standard"},
            )
            self.assertEqual(resp.status_code, 200)
            self.assertIn("event: progress", resp.text)
            self.assertIn("event: complete", resp.text)

        # Reject unsupported file extension
        bad_upload = self.client.post(
            "/api/docs/upload",
            files={"file": ("malware.exe", b"binary", "application/octet-stream")},
        )
        self.assertEqual(bad_upload.status_code, 400)

    def test_503_high_demand_falls_back_to_next_gemini_model(self) -> None:
        attempted_models: list[str] = []

        class FakeFallbackInteractions:
            def create(self, *, model, input, **kwargs):
                attempted_models.append(model)
                if model == "gemini-4-hydrogen":
                    raise RuntimeError(
                        "Error code: 503 - {'error': {'message': 'gemini-4-hydrogen is currently experiencing high demand', 'code': 'service_unavailable'}}"
                    )
                return SimpleNamespace(id="txt_fallback", output_text=_sample_notes_json("Pointers in C"))

        fake_client = SimpleNamespace(interactions=FakeFallbackInteractions())

        with (
            patch.dict(os.environ, {"GEMINI_API_KEY": "test-key", "GEMINI_TEXT_MODEL": "gemini-4-hydrogen"}),
            patch("src.rag.gemini_client.time.sleep"),
            patch("src.rag.notes_service.genai.Client", return_value=fake_client),
            patch("src.rag.notes_service.generate_educational_image") as mock_img,
        ):
            mock_img.return_value = {
                "imageUrl": "/generated/notes/fallback_mock.png",
                "mimeType": "image/png",
                "filename": "fallback_mock.png",
            }
            resp = self.client.post(
                "/api/notes/generate-stream",
                json={"topic": "Pointers in C", "subject": "C Programming", "level": "Intermediate", "depth": "standard"},
            )
            self.assertEqual(resp.status_code, 200)
            self.assertIn("switching to gemini-3.5-flash-lite", resp.text)
            self.assertIn("event: complete", resp.text)
            self.assertIn('"modelUsed": "gemini-3.5-flash-lite"', resp.text)
            self.assertEqual(attempted_models, ["gemini-4-hydrogen", "gemini-4-hydrogen", "gemini-3.5-flash-lite"])

    def test_comprehensive_pipeline_and_visual_necessity(self) -> None:
        sample_questions = (
            [PracticeQuestionItem(category="short", question=f"Short Q{i}", answer="Ans", explanation="Exp") for i in range(1, 6)]
            + [PracticeQuestionItem(category="conceptual", question=f"Concept Q{i}", answer="Ans", explanation="Exp") for i in range(1, 6)]
            + [PracticeQuestionItem(category="application", question=f"App Q{i}", answer="Ans", explanation="Exp") for i in range(1, 4)]
            + [PracticeQuestionItem(category="long", question=f"Long Q{i}", answer="Ans", explanation="Exp") for i in range(1, 3)]
        )
        outline = TextbookOutlinePayload(
            title="Complete Guide to SQL",
            level="Advanced",
            subjectCategory="computer_science",
            overview="Comprehensive coverage of relational SQL from theory to query execution.",
            ragNotice=None,
            chapters=[
                ChapterPlan(
                    chapterNumber=1,
                    title="Relational Foundations",
                    sectionKind="introduction_definition",
                    focus="Relational model and SQL categories",
                    subtopics=["Tuples and Relations", "DDL vs DML"],
                    needsDiagram=False,
                    needsImage=False,
                ),
                ChapterPlan(
                    chapterNumber=2,
                    title="Query Execution Pipeline",
                    sectionKind="working_architecture",
                    focus="Parser, Optimizer, Execution Engine",
                    subtopics=["Logical Plan", "Physical Plan"],
                    needsDiagram=True,
                    diagramReason="Execution pipeline stages",
                    needsImage=True,
                    imageReason="Query engine architecture layers",
                ),
            ],
            examPoints=ExamPointsSection(
                importantDefinitions=["SQL: Structured Query Language"],
                keyTechnicalPoints=["Declarative query semantics"],
                frequentlyAskedQuestions=["Explain query optimization stages."],
                shortAnswerPointers=["ACID properties"],
                longAnswerPointers=["Describe SQL execution pipeline."],
                importantDifferences=["DDL vs DML"],
            ),
            quickRevision=QuickRevisionSection(
                keywords=["SQL", "B+ Tree", "Optimizer"],
                keyPoints=["SQL is declarative."],
                summary="SQL separates what to retrieve from how to execute.",
                formulasOrSyntax=["SELECT cols FROM table WHERE cond;"],
            ),
            practiceQuestions=sample_questions,
            keyPoints=["SQL is declarative.", "Indexes accelerate selective predicates."],
            conclusion="Mastering SQL requires understanding both syntax and execution plans.",
        )

        class FakeComprehensiveInteractions:
            def create(self, *, model, input, **kwargs):
                if "designing an exhaustive" in input:
                    return SimpleNamespace(id="out_1", output_text=outline.model_dump_json())
                if "SECTION 1:" in input:
                    ch1 = ChapterContentPayload(
                        blocks=[
                            {"type": "heading", "level": 2, "text": "1. Relational Foundations"},
                            {"type": "definition", "title": "Relation", "formalDefinition": "A table of tuples.", "text": "Rows and columns.", "items": ["tuple", "attribute"]},
                            {"type": "paragraph", "text": "Relations store tuples with typed attributes."},
                            {"type": "code", "language": "sql", "title": "Create Table", "text": "CREATE TABLE users (id INT PRIMARY KEY);", "expectedOutput": "Query OK, 0 rows affected"},
                        ]
                    )
                    return SimpleNamespace(id="ch_1", output_text=ch1.model_dump_json())
                ch2 = ChapterContentPayload(
                    blocks=[
                        {"type": "heading", "level": 2, "text": "2. Query Execution Pipeline"},
                        {"type": "paragraph", "text": "Queries pass through parsing, binding, optimization, and execution."},
                        {
                            "type": "diagram",
                            "title": "SQL Execution Flow",
                            "mermaid": 'flowchart LR\n  A["SQL Text"] --> B["Parser"] --> C["Optimizer"]',
                            "caption": "SQL query compilation steps",
                            "explanation": "Converts declarative SQL into an executable physical plan.",
                        },
                        {
                            "type": "image",
                            "title": "DBMS Engine Layers",
                            "prompt": "Textbook illustration of SQL DBMS storage and query engine layers",
                            "caption": "Layered DBMS architecture",
                        },
                    ]
                )
                return SimpleNamespace(id="ch_2", output_text=ch2.model_dump_json())

        fake_client = SimpleNamespace(interactions=FakeComprehensiveInteractions())

        with (
            patch.dict(os.environ, {"GEMINI_API_KEY": "test-key"}),
            patch("src.rag.notes_service.genai.Client", return_value=fake_client),
            patch("src.rag.notes_service.generate_educational_image") as mock_img,
        ):
            mock_img.return_value = {
                "imageUrl": "/generated/notes/dbms.svg",
                "mimeType": "image/svg+xml",
                "filename": "dbms.svg",
            }
            resp = self.client.post(
                "/api/notes/generate-stream",
                json={"topic": "SQL", "subject": "DBMS", "unit": "Unit 3", "level": "Advanced", "depth": "comprehensive"},
            )
            self.assertEqual(resp.status_code, 200)
            self.assertIn("Written section", resp.text)
            self.assertIn("event: complete", resp.text)
            self.assertIn('"type": "code"', resp.text)
            self.assertIn('"type": "definition"', resp.text)
            self.assertIn('"practiceQuestions":', resp.text)
            self.assertIn('"wordCount":', resp.text)
            self.assertEqual(mock_img.call_count, 1)

    def test_free_tier_429_falls_back_to_fast_svg(self) -> None:
        class FakeSvgInteractions:
            def create(self, *, model, input, **kwargs):
                if "image" in model or "nano-banana" in model:
                    raise RuntimeError(
                        "Error code: 429 - {'error': {'message': 'Rate limit exceeded (limit: 0 input tokens per minute on Free Tier)', 'code': 'too_many_requests'}}"
                    )
                return SimpleNamespace(
                    id="svg_1",
                    output_text='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 440"><rect width="100" height="50"/><script>evil()</script></svg>',
                )

        fake_client = SimpleNamespace(interactions=FakeSvgInteractions())
        with (
            patch.dict(os.environ, {"GEMINI_API_KEY": "test-key"}),
            patch("src.rag.image_service.build_client", return_value=fake_client),
            patch("src.rag.image_service._FREE_TIER_RASTER_UNTIL", 0.0),
        ):
            res = generate_educational_image("SQL Query Optimizer", output_dir=self.tmp / "generated")
            self.assertEqual(res["mimeType"], "image/svg+xml")
            saved_svg = (self.tmp / "generated" / res["filename"]).read_text(encoding="utf-8")
            self.assertIn("<svg", saved_svg)
            self.assertNotIn("<script", saved_svg)


if __name__ == "__main__":
    unittest.main()
