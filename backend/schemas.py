"""Request models shared by the API and database seed data."""

from typing import Literal

from pydantic import BaseModel, Field

SaveAction = Literal["save", "publish", "unpublish"]


class Question(BaseModel):
    id: str = Field(pattern=r"^[a-zA-Z0-9-]{1,64}$")
    type: Literal["Short text", "Long text", "Multiple choice", "Dropdown", "Email", "Number", "Yes/No", "Rating"]
    title: str = Field(max_length=500)
    description: str = Field(default="", max_length=2000)
    required: bool = False
    options: list[str] = Field(default_factory=list, max_length=50)
    art: bool = False


class Form(BaseModel):
    title: str = Field(max_length=120)
    questions: list[Question] = Field(max_length=100)
    theme: Literal["Blue", "Forest", "Plum"] = "Blue"
    ending: str = Field(default="Thanks for your feedback!",max_length=500)


class Submission(BaseModel):
    rev: int
    answers: dict[str, str]
