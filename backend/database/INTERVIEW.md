# Explaining Arcform's database

## A short answer

“I use SQLAlchemy to describe five related tables as Python classes. FastAPI validates input with Pydantic, then the repository reads and saves the records. Each form has a draft revision and an optional published revision. Each submission points to the version the respondent saw, so editing the form later won't change what appears in an old response.”

| Class in models.py | One row represents | Primary key |
| --- | --- | --- |
| FormRecord | A form with its current draft and published revision numbers | Form ID |
| FormVersion | A snapshot of the title, ordered questions, settings and ending | Form ID and revision |
| SubmissionRecord | One completed response to a particular version | Submission ID |
| Answer | One answer within a submission | Submission ID and question ID |
| SubmissionContext | Optional device and country information | Submission ID |

The two-part keys are composite primary keys. They allow different forms to have a revision 1, and different submissions to answer the same question. A foreign key ensures the referenced record exists. Cascading deletes remove dependent records when the owner deletes a form.

## Walk through a submission

1. In `routes/public.py`, FastAPI parses a Pydantic `Submission`. The route checks the published version and validates the answers.
2. In `repository.save_response`, the SQLite session looks up the form by its primary key with `db.get(FormRecord, key)`. A stale revision gets an HTTP 409 conflict.
3. Python creates the submission and its answers. For example, one rating of five looks like this.

```python
submission = SubmissionRecord(form_id="feedback", rev=1)
submission.answers = [Answer(question="q1", value="5")]
db.add(submission)
db.commit()
```

The relationship tells SQLAlchemy to save the parent first and fill in the submission ID on each answer. The transaction saves the response as a unit. Closing a session with uncommitted work rolls it back.

## Interview questions

**Why separate Pydantic and ORM models?** Pydantic describes what the API accepts. SQLAlchemy describes how the database stores it. One incoming answers dictionary becomes multiple Answer rows.

**How do flush and commit differ?** Flush sends pending changes to the database inside the transaction. Commit makes the transaction permanent. When creating a form, the code flushes the form first so its first version can reference it.

**Why store questions as JSON?** Each version needs a complete ordered snapshot. JSON keeps question order and settings together. The trade-off is that querying individual questions across versions is harder. Separate answer rows let us group responses by question ID.

**What if two people save the same draft?** The client sends the revision it edited. SQLite reserves the writer before checking the revision. After the first save, the other request has an outdated revision and gets HTTP 409. D1 checks inside its write trigger.

**Does the hosted database use a SQLAlchemy session?** Arcform accesses Cloudflare D1 over HTTP. SQLAlchemy builds read queries and the adapter sends compiled SQLite statements and bound parameters to D1. A local session cannot commit a series of HTTP requests together. D1 therefore uses a database trigger to save each revision or response in one operation. Local SQLite uses ordinary ORM sessions for those writes.
