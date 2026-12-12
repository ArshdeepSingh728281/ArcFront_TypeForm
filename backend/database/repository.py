"""Form storage. Both providers use the same model-based read queries."""

import json

from fastapi import HTTPException
from sqlalchemy import delete, func, literal_column, select

from .connection import Database
from .d1 import D1
from .models import Answer, FormRecord, FormVersion, SubmissionRecord, SubmissionContext


def read(db: Database, query):
    if isinstance(db, D1):
        return db.query(query)
    return db.execute(query).mappings()


def list_forms(db: Database):
    count = (
        select(func.count(SubmissionRecord.id))
        .where(SubmissionRecord.form_id == FormRecord.id)
        .scalar_subquery()
    )
    query = (
        select(FormRecord.id, FormRecord.draft, FormRecord.published,
               FormVersion.definition, count.label("responses"))
        .join(FormVersion, FormRecord.id == FormVersion.form_id)
        .where(FormRecord.draft == FormVersion.rev)
        .order_by(literal_column("forms.rowid"))
    )
    return [
        {
            **json.loads(row["definition"]),
            "id": row["id"],
            "rev": row["draft"],
            "published": row["published"],
            "count": row["responses"],
        }
        for row in read(db, query)
    ]


def delete_form(db: Database, key: str):
    # The foreign keys cascade the deletion to versions, submissions and answers.
    statement = delete(FormRecord).where(FormRecord.id == key)
    if isinstance(db, D1):
        db.query(statement)
    else:
        db.execute(statement)
        db.commit()


def current_version(db: Database, key: str, revision: int):
    query = select(FormRecord.published).where(
        FormRecord.id == key, FormRecord.draft == revision
    )
    return read(db, query).fetchone()


def save_version(db: Database, key: str, revision: int, published: int | None, body: str):
    if isinstance(db, D1):
        db.save_version(key, revision, published, body)
        return

    next_revision = revision + 1
    if revision == 0:
        form = FormRecord(id=key, draft=next_revision)
        db.add(form)
        db.flush()
    else:
        form = db.get(FormRecord, key)
        if not form or form.draft != revision:
            raise HTTPException(409, "Form changed. Reload before continuing.")

    db.add(FormVersion(form_id=key, rev=next_revision, definition=body))
    db.flush()
    form.draft = next_revision
    form.published = published

    # Keep versions that are still live or needed to interpret old answers.
    keep = [next_revision]
    if published is not None:
        keep.append(published)
    obsolete = delete(FormVersion).where(
        FormVersion.form_id == key,
        FormVersion.rev.not_in(keep),
        ~FormVersion.submissions.any(),
    )
    db.execute(obsolete)
    db.commit()


def published_form(db: Database, key: str):
    query = (
        select(FormVersion.definition, FormVersion.rev)
        .join(FormRecord, FormRecord.id == FormVersion.form_id)
        .where(FormRecord.id == key, FormRecord.published == FormVersion.rev)
    )
    row = read(db, query).fetchone()
    if not row:
        raise HTTPException(404, "This form is unavailable.")
    return {**json.loads(row["definition"]), "rev": row["rev"]}


def save_response(db: Database, key: str, revision: int, answers: dict[str, str], context: dict):
    if isinstance(db, D1):
        db.save_response(key, revision, answers, context)
        return

    form = db.get(FormRecord, key)
    if not form or form.published != revision:
        raise HTTPException(409, "Form changed. Reload before continuing.")

    submission = SubmissionRecord(form_id=key, rev=revision)
    submission.answers = [
        Answer(question=question_id, value=value)
        for question_id, value in answers.items()
    ]
    db.add(submission)
    db.flush()
    db.add(SubmissionContext(submission=submission.id, **context))
    db.commit()


def list_responses(db: Database, key: str):
    query = (
        select(SubmissionRecord.id, SubmissionRecord.created, SubmissionRecord.rev,
               SubmissionContext.country, SubmissionContext.device,
               SubmissionContext.platform, SubmissionContext.browser,
               FormVersion.definition, Answer.question, Answer.value)
        .select_from(SubmissionRecord)
        .join(FormVersion)
        .outerjoin(SubmissionRecord.answers)
        .outerjoin(SubmissionContext, SubmissionContext.submission == SubmissionRecord.id)
        .where(SubmissionRecord.form_id == key)
        .order_by(SubmissionRecord.id.desc())
    )

    # Keep the exact questions seen at submission time, including deleted ones.
    responses = {}
    for row in read(db, query):
        submission_id = row["id"]
        if submission_id not in responses:
            responses[submission_id] = {
                "id": submission_id,
                "created": row["created"],
                "revision": row["rev"],
                "country": row["country"],
                "device": row["device"] or "Unknown",
                "platform": row["platform"] or "Unknown",
                "browser": row["browser"] or "Unknown",
                "questions": json.loads(row["definition"])["questions"],
                "answers": {},
            }
        if row["question"]:
            responses[submission_id]["answers"][row["question"]] = row["value"]
    return list(responses.values())
