import json
import unittest
from unittest.mock import AsyncMock, patch

import httpx
from fastapi import HTTPException, Request

from backend.routes.ai import FormPrompt, generate
from backend.schemas import Form, Question
from backend.services.ai import parse_proposal
from backend.services.insights import AnalyticsReport, summarize
from pydantic import ValidationError
from backend.services.ai_limits import AILimiter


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

    def test_invalid_choices_rejected(self):
        proposal = {"title": "Poll", "questions": [
            {"type": "Dropdown", "title": "Pick one", "options": ["A", "a"]}
        ]}
        with self.assertRaises(HTTPException):
            parse_proposal(json.dumps(proposal), None)


class GenerationTests(unittest.IsolatedAsyncioTestCase):
    @patch("backend.services.insights.complete", new_callable=AsyncMock)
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

    @patch("backend.routes.ai.limiter", new_callable=AILimiter)
    @patch("backend.routes.ai.generate_form", new_callable=AsyncMock)
    @patch("backend.services.ai_limits.monotonic")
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
    @patch("backend.services.ai.httpx.AsyncClient.post", new_callable=AsyncMock)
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
