"""Sample forms and fictional responses for a new database."""

from sqlalchemy.orm import Session

# from ..schemas import Form, Question
from schemas import Form, Question
from .models import Answer, FormRecord, FormVersion, SubmissionRecord


FEEDBACK = [
    ("Multiple choice", "How did you hear about us?",
     ["Social media", "Search engine", "Friend or colleague", "Other"]),
    ("Rating", "How would you rate your experience?", []),
    ("Long text", "What could we improve?", []),
    ("Yes/No", "Would you recommend us?", []),
    ("Short text", "What’s your name?", []),
    ("Email", "What’s your email?", []),
]

WORKSHOP = [
    ("Short text", "What’s your name?", []),
    ("Dropdown", "Choose a session", ["Design", "Research", "Engineering"]),
    ("Number", "How many guests are joining you?", []),
    ("Email", "Where should we send the invitation?", []),
]


def sample_questions(items):
    return [
        Question(
            id=f"q{index}",
            title=title,
            type=kind,
            options=options,
            art=index == 0,
            required=index < 2,
            description="Choose one option" if kind == "Multiple choice" else "",
        )
        for index, (kind, title, options) in enumerate(items)
    ]


def add_form(db: Session, key: str, form: Form, rows: list[list[str]]):
    record = FormRecord(id=key, draft=1)
    db.add(record)
    db.flush()
    db.add(FormVersion(form_id=key, rev=1, definition=form.model_dump_json()))
    db.flush()
    record.published = 1

    for values in rows:
        submission = SubmissionRecord(form_id=key, rev=1)
        submission.answers = [
            Answer(question=question.id, value=value)
            for question, value in zip(form.questions, values, strict=True)
        ]
        db.add(submission)


def seed(db: Session):
    add_form(
        db,
        "feedback",
        Form(title="Product feedback", questions=sample_questions(FEEDBACK)),
        [
            ["Social media", "5", "More templates", "Yes", "Alex", "alex@example.org"],
            ["Search engine", "4", "Offline mode", "Yes", "Sam", "sam@example.org"],
            ["Social media", "3", "Faster loading", "No", "Jo", "jo@example.org"],
        ],
    )
    add_form(
        db,
        "workshop",
        Form(title="Workshop registration", questions=sample_questions(WORKSHOP)),
        [
            ["Taylor", "Design", "2", "taylor@example.org"],
            ["Raj", "Research", "1", "raj@example.org"],
        ],
    )
