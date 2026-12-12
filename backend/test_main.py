import os
import sqlite3
import unittest
from unittest.mock import patch

import httpx
from sqlalchemy.orm import Session
from sqlalchemy import select
from fastapi.testclient import TestClient

from backend.main import app
from backend.init_d1 import initialize, upgrade_context

from fastapi import HTTPException, Request

from backend.database.connection import create_sqlite_engine, initialize_sqlite
from backend.database.models import FormRecord
from backend.database.d1 import D1
from backend.database import repository
from backend.routes.forms import create_form, delete_form, results, save_form
from backend.routes.public import get_public_form, submit
from backend.schemas import Form, Submission


class StorageTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_sqlite_engine(":memory:")
        self.addCleanup(self.engine.dispose)
        initialize_sqlite(self.engine)
        self.db = Session(self.engine.execution_options(writing=True))
        self.addCleanup(self.db.close)

    @patch.dict(os.environ, TRUST_CLOUDFLARE="1")
    def test_device_country_and_legacy_rows(self):
        request = Request({"type": "http", "headers": [
            (b"user-agent", b"Mozilla/5.0 (iPhone) Mobile Safari/605"),
            (b"cf-ipcountry", b"IN"),
        ]})
        data = Submission(rev=1, answers={"q0": "Social media", "q1": "5"})
        submit("feedback", data, self.db, request)
        newest, previous, *_ = results("feedback", self.db)
        self.assertEqual(newest["country"], "IN")
        self.assertEqual(newest["device"], "Phone")
        self.assertEqual(newest["platform"], "iOS")
        self.assertEqual(newest["browser"], "Safari")
        self.assertEqual(previous["device"], "Unknown")
        self.assertIsNone(previous["country"])

    def test_revision_lifecycle(self):
        original = get_public_form("feedback", self.db)
        draft = Form(**original)
        draft.questions[0].title = "New question"
        save_form("feedback", 1, draft, "save", self.db)
        self.assertEqual(get_public_form("feedback", self.db), original)
        save_form("feedback", 2, draft, "publish", self.db)
        self.assertEqual(get_public_form("feedback", self.db)["rev"], 3)
        self.assertNotEqual(results("feedback", self.db)[0]["questions"][0]["title"],
                            "New question")
        with self.assertRaises(HTTPException) as caught:
            submit("feedback", Submission(rev=1, answers={}), self.db)
        self.assertEqual(caught.exception.status_code, 409)
        save_form("feedback", 3, draft, "unpublish", self.db)
        with self.assertRaises(HTTPException):
            get_public_form("feedback", self.db)
        delete_form("feedback", self.db)
        self.assertFalse(results("feedback", self.db))
        self.assertFalse(self.db.connection().exec_driver_sql("PRAGMA foreign_key_check").fetchall())

    def test_reopening_does_not_reseed_deleted_forms(self):
        delete_form("feedback", self.db)
        initialize_sqlite(self.engine)
        self.assertEqual(self.db.scalars(select(FormRecord.id)).all(), ["workshop"])

    def test_stale_write_rejected(self):
        form = Form(**get_public_form("feedback", self.db))
        save_form("feedback", 1, form, "publish", self.db)
        with self.assertRaises(HTTPException) as caught:
            repository.save_version(self.db, "feedback", 1, 1, form.model_dump_json())
        self.assertEqual(caught.exception.status_code, 409)

    def test_invalid_submissions_rollback(self):
        good = {"q0": "Test", "q1": "Design", "q2": "10", "q3": "a@example.org"}
        for field, value in [("q0", ""), ("q1", "Unknown"), ("q2", "nan"),
                             ("q3", "invalid"), ("q9", "unknown")]:
            data = Submission(rev=1, answers={**good, field: value})
            with self.assertRaises(HTTPException):
                submit("workshop", data, self.db)
        self.assertEqual(len(results("workshop", self.db)), 2)
        submit("workshop", Submission(rev=1, answers=good), self.db)
        self.assertEqual(results("workshop", self.db)[0]["answers"], good)


class LocalD1(D1):
    """Run D1 statements on a temporary SQLite database instead of over HTTP."""

    def __init__(self):
        self.local = sqlite3.connect(":memory:", isolation_level=None)
        self.local.row_factory = sqlite3.Row
        self.local.execute("PRAGMA foreign_keys=ON")

    def execute(self, sql, params=()):
        return self.local.execute(sql, params)

    def close(self):
        self.local.close()


class D1Tests(unittest.TestCase):
    def test_d1_workflow_offline(self):
        db = LocalD1()
        self.addCleanup(db.close)
        initialize(db, None)
        upgrade_context(db)
        draft = Form(**get_public_form("feedback", db))
        key = create_form(draft, db)["id"]
        save_form(key, 1, draft, "publish", db)
        data = Submission(rev=2, answers={"q0": "Social media", "q1": "5"})
        request = Request({"type":"http","headers":[
            (b"user-agent", b"Mozilla/5.0 (Windows NT 10.0) Chrome/123.0"),
            (b"cf-ipcountry", b"US"),
        ]})
        with patch.dict(os.environ, TRUST_CLOUDFLARE="0"):
            submit(key, data, db, request)
        row = results(key, db)[0]
        self.assertEqual(row["answers"], data.answers)
        self.assertEqual(row["device"], "Desktop")
        self.assertEqual(row["browser"], "Chrome")
        self.assertIsNone(row["country"])
        delete_form(key, db)
        self.assertEqual(db.execute("SELECT count(*) FROM submission_context").fetchone()[0], 0)
        self.assertEqual(results(key, db), [])
        self.assertEqual(len(repository.list_forms(db)), 2)

    def test_import_and_prevent_overwrite(self):
        target = sqlite3.connect(":memory:")
        target.row_factory = sqlite3.Row
        target.execute("PRAGMA foreign_keys=ON")
        self.addCleanup(target.close)
        initialize(target, None)
        self.assertEqual(target.execute("SELECT count(*) FROM submissions").fetchone()[0], 5)
        with self.assertRaises(RuntimeError):
            initialize(target, None)

    @patch.dict(os.environ, {
        "DB_PROVIDER": "d1",
        "CLOUDFLARE_ACCOUNT_ID": "a" * 32,
        "CLOUDFLARE_D1_DATABASE_ID": "b" * 36,
        "CLOUDFLARE_API_TOKEN": "test-only",
    })
    @patch("backend.database.d1.httpx.Client")
    def test_d1_submission(self, client_factory):
        # Exercise FastAPI and the D1 transport without sending network requests.
        post = client_factory.return_value.post
        def response(rows):
            return httpx.Response(200, json={"success": True, "result": [{"results": rows}]})

        definition = Form(title="Example", questions=[]).model_dump_json()
        post.side_effect = [
            response([]),  # Startup connectivity check
            response([{"definition": definition, "rev": 2}]),
            response([]),  # Atomic submission
        ]
        with TestClient(app) as client:
            result = client.post("/api/public/example", json={"rev": 2, "answers": {}})
        self.assertEqual(result.status_code, 200)
        query = post.call_args.kwargs["json"]
        self.assertIn("response_writes", query["sql"])
        self.assertEqual(query["params"][:3], ["example", 2, "{}"])
        self.assertIn("browser", query["params"][3])
