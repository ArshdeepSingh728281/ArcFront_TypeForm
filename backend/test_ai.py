import json
import unittest
from unittest.mock import AsyncMock, patch

import httpx
from fastapi import HTTPException, Request

from routes.ai import FormPrompt, generate
from schemas import Form, Question
from services.ai import parse_proposal
from services.design import suggest_design
from services.insights import AnalyticsReport, summarize
from pydantic import ValidationError
from services.ai_limits import AILimiter


class ProposalTests(unittest.TestCase):
    def test_edit_preserves_original_ids_and_assigns_unique_new_ids(self):
        original = Form(title="Survey", questions=[
            Question(id="first", type="Email", title="Email?", required=True)
        ])
        changes = {"questions": [
            {"id": "first", "required": False},
            {"id": "new", "title": "Name?", "type": "Short text"},
            {"id": "new", "title": "Comments?", "type": "Long text"},
        ]}
        revised = parse_proposal(json.dumps(changes), original)
        self.assertEqual(revised.questions[0].id, "first")
        self.assertFalse(revised.questions[0].required)
        self.assertTrue(original.questions[0].required)
        self.assertEqual(len({q.id for q in revised.questions}), 3)

    def test_same_theme_restyle_preserves_draft(self):
        from schemas import SuggestedDesign
        original = Form(title="Book club", design=SuggestedDesign.fallback().design,
                        questions=[Question(id="q", type="Short text", title="")])
        change = {"design": {"font": "Literary", "end": "#ffeedd"}}
        result = parse_proposal(json.dumps(change), original)
        self.assertEqual(result.theme, original.theme)
        self.assertEqual(result.design.font, "Literary")
        self.assertEqual(result.design.end, "#ffeedd")
        self.assertEqual(result.design.ink, original.design.ink)
        self.assertEqual(result.questions, original.questions)
        self.assertNotEqual(original.design.font, result.design.font)

    def test_invalid_choices_rejected(self):
        proposal = {"title": "Poll", "questions": [
            {"type": "Dropdown", "title": "Pick one", "options": ["A", "a"]}
        ]}
        with self.assertRaises(HTTPException):
            parse_proposal(json.dumps(proposal), None)


class GenerationTests(unittest.IsolatedAsyncioTestCase):
    @patch("services.design.complete", new_callable=AsyncMock)
    async def test_design_and_creation(self, complete):
        style = {"theme": "Rose", "design": {
            "background": "#ffffff", "end": "#ffddee", "ink": "#222222",
            "accent": "#992233", "angle": 135, "gradient": True, "font": "Editorial",
        }}
        form = Form(title="Wedding", questions=[Question(id="q", type="Yes/No", title="Attending?")])
        complete.return_value = json.dumps(style)
        suggestion = await suggest_design(form, "Romantic")
        self.assertTrue(suggestion.design.aiGenerated)
        self.assertEqual(suggestion.model_dump(exclude={"design": {"aiGenerated"}}), style)
        context = json.loads(complete.call_args.args[1])
        self.assertEqual(context["questions"][0]["title"], "Attending?")
        self.assertEqual(context["style_request"], "Romantic")
        self.assertIsNone(form.design)
        created = parse_proposal(json.dumps({**form.model_dump(), **style}), None)
        self.assertEqual(created.design, suggestion.design)
        style["design"].update(gradient=False, end="#FFFFFF")
        complete.return_value = json.dumps(style)
        for result in (await suggest_design(form, ""), parse_proposal(
                json.dumps({**form.model_dump(), **style}), None), parse_proposal(form.model_dump_json(), None)):
            self.assertTrue(result.design.gradient)
            self.assertNotEqual(result.design.background.lower(), result.design.end.lower())
        style["design"]["accent"] = "invalid"
        complete.return_value = json.dumps(style)
        with self.assertRaises(HTTPException):
            await suggest_design(form, "")


    @patch("services.insights.complete", new_callable=AsyncMock)
    async def test_summary_accepts_aggregates_only(self, complete):
        question = {"title": "Comments?", "type": "Long text", "answered": 3, "skipped": 1}
        report = AnalyticsReport(submissions=4, questions=[question])
        response = {"overview":"Four submissions.", "findings":["Three of four answered."],
                    "next_step":"Review the comments."}
        complete.return_value = json.dumps(response)
        self.assertEqual((await summarize(report)).model_dump(), response)
        self.assertEqual(json.loads(complete.call_args.args[1]), report.model_dump(exclude_none=True))
        self.assertEqual(json.loads(complete.call_args.args[1])["questions"], [question])
        for extra in [{"comments": ["private"]}, {"counts": {"private": 3}}, {"email": "private"}]:
            with self.assertRaises(ValidationError):
                AnalyticsReport(submissions=4, questions=[{**question, **extra}])

    @patch("routes.ai.limiter", new_callable=AILimiter)
    @patch("routes.ai.generate_form", new_callable=AsyncMock)
    @patch("services.ai_limits.monotonic")
    async def test_shared_creation_and_edit_budget(self, clock, provider, limiter):
        clock.return_value = 100
        client = Request({"type": "http", "client": ("first", 1)})
        prompt = FormPrompt(prompt="Make a survey")
        for _ in range(5):
            await generate(prompt, client)
        clock.return_value = 115.2
        edit = FormPrompt(prompt="Edit", form=Form(title="Survey", questions=[]))
        with self.assertRaises(HTTPException) as blocked:
            await generate(edit, client)
        self.assertEqual(blocked.exception.status_code, 429)
        self.assertEqual(blocked.exception.headers["Retry-After"], "45")
        self.assertEqual(provider.await_count, 5)
        await generate(prompt, Request({"type": "http", "client": ("second", 1)}))
        clock.return_value = 160
        await generate(edit, client)
        self.assertEqual(provider.await_count, 7)

    def test_global_budget_and_concurrency(self):
        limiter = AILimiter()
        with limiter.acquire("a"), limiter.acquire("b"), limiter.acquire("c"):
            with self.assertRaises(HTTPException) as busy:
                with limiter.acquire("d"):
                    self.fail("Fourth concurrent request was accepted")
            self.assertEqual(busy.exception.headers["Retry-After"], "3")
        for index in range(9):
            with limiter.acquire(str(index)):
                pass
        with self.assertRaises(HTTPException) as blocked:
            with limiter.acquire("another"):
                self.fail("Thirteenth request was accepted")
        self.assertEqual(blocked.exception.status_code, 429)

    @patch.dict("os.environ", NVIDIA_API_KEY="test-key")
    @patch("services.ai.httpx.AsyncClient.post", new_callable=AsyncMock)
    async def test_excludes_responses(self, post):
        original = {"title": "Poll", "questions": [
            {"type": "Rating", "title": "Rate it", "id": "q1"}
        ]}
        content = json.dumps(original)
        post.return_value = httpx.Response(200, json={"choices": [{"message": {"content": content}}]})
        request = FormPrompt(prompt="Keep this poll", form={**original, "answers": ["private"]})
        result = await generate(request, Request({"type": "http", "client": ("test", 1)}))
        self.assertEqual(result.title, "Poll")
        self.assertNotIn("private", json.dumps(post.call_args.kwargs["json"]))
