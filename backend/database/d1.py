"""Cloudflare D1 REST transport. Secrets are read only from the server process."""

import json
import os
import re

import httpx
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.dialects import sqlite

from .models import FormRecord


class Cursor:
    def __init__(self, rows):
        self.rows = rows

    def __iter__(self):
        return iter(self.rows)

    def fetchone(self):
        return next(iter(self.rows), None)


class D1:
    def __init__(self):
        account = os.environ["CLOUDFLARE_ACCOUNT_ID"]
        database = os.environ["CLOUDFLARE_D1_DATABASE_ID"]
        token = os.environ["CLOUDFLARE_API_TOKEN"]
        if not re.fullmatch("[0-9a-f]{32}", account) or not re.fullmatch("[0-9a-f-]{36}", database):
            raise ValueError("Invalid Cloudflare account or database identifier")
        self.url = f"https://api.cloudflare.com/client/v4/accounts/{account}/d1/database/{database}/query"
        self.client = httpx.Client(headers={"Authorization": f"Bearer {token}"}, timeout=20)

    def close(self):
        self.client.close()

    def query(self, statement):
        """Compile SQLAlchemy expressions for the D1 HTTP API with bound values."""
        compiled = statement.compile(dialect=sqlite.dialect())
        values = [compiled.params[name] for name in compiled.positiontup]
        return self.execute(str(compiled), values)

    def check_connection(self):
        self.query(select(FormRecord.id).limit(1))

    # A D1 HTTP request cannot share a local ORM transaction. Each view executes
    # its trigger in one atomic statement, including the revision check.
    def save_version(self, key, revision, published, body):
        self.execute("INSERT INTO form_writes VALUES (?, ?, ?, ?)",
                     (key, revision, published, body))

    def save_response(self, key, revision, answers, context):
        self.execute("INSERT INTO response_writes_v2 VALUES (?, ?, ?, ?)",
                     (key, revision, json.dumps(answers), json.dumps(context)))

    def execute(self, sql, params=()):
        try:
            response = self.client.post(self.url, json={"sql": sql, "params": list(params)})
            payload = response.json()
        except (httpx.HTTPError, ValueError) as exc:
            raise HTTPException(503, "Cloudflare D1 is unreachable.") from exc
        if not response.is_success or not payload.get("success"):
            errors = str(payload.get("errors"))
            if "stale_revision" in errors:
                raise HTTPException(409, "Form changed. Reload before continuing.")
            raise HTTPException(503, f"D1 query failed (HTTP {response.status_code}).")
        return Cursor(payload["result"][-1]["results"])
