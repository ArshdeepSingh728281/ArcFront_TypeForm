"""Drafts can be incomplete. A published form and its answers must be valid."""

import re

from fastapi import HTTPException

# from ..schemas import Form, Question
from schemas import Form, Question


def validate_publication(form: Form):
    if not form.title.strip() or not form.questions or not form.ending.strip():
        raise HTTPException(422, "Add a form title, questions and an ending.")

    if len({question.id for question in form.questions}) != len(form.questions):
        raise HTTPException(422, "Duplicate question IDs")

    for number, question in enumerate(form.questions, 1):
        if not question.title.strip():
            raise HTTPException(422, f"Enter a title for question {number}.")
        if question.type in ("Multiple choice", "Dropdown"):
            options = {option.strip().lower() for option in question.options}
            if "" in options or len(options) < 2 or len(options) != len(question.options):
                raise HTTPException(422, f"Add distinct choices to question {number}.")


def valid_answer(question: Question, raw: str) -> bool:
    value = raw.strip()
    if not value:
        return not question.required
    if question.type == "Email":
        return len(value) <= 254 and bool(re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", value))
    if question.type == "Number":
        return len(value) <= 100 and bool(re.fullmatch(r"[+-]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)", value))
    if question.type == "Yes/No":
        return raw in ("Yes", "No")
    if question.type == "Rating":
        return raw in ("1", "2", "3", "4", "5")
    if question.type in ("Multiple choice", "Dropdown"):
        return raw in question.options
    return len(raw) <= 5000


def validate_answers(form: Form, answers: dict[str, str]) -> dict[str, str]:
    if answers.keys() - {question.id for question in form.questions}:
        raise HTTPException(422, "Unknown question")
    for number, question in enumerate(form.questions, 1):
        if not valid_answer(question, answers.get(question.id, "")):
            raise HTTPException(422, f"Check your answer to question {number}.")
    return {key: value for key, value in answers.items() if value.strip()}
