"""Request models shared by the API and database seed data."""

from typing import Annotated, Literal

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


Color = Annotated[str, Field(pattern=r"^#[0-9a-fA-F]{6}$")]


class Design(BaseModel):
    background: Color
    end: Color
    ink: Color
    accent: Color
    gradient: bool
    angle: int = Field(ge=0, le=360)
    font: Literal["Classic", "Modern", "Editorial", "Literary", "Friendly", "Mono"]


class Form(BaseModel):
    title: str = Field(max_length=120)
    questions: list[Question] = Field(max_length=100)
    design: Design | None = None
    theme: Literal["Blue", "Forest", "Plum", "Sand", "Midnight", "Rose", "Lagoon", "Sunrise", "Aurora"] = "Blue"
    ending: str = Field(default="Thanks for your feedback!",max_length=500)


class Submission(BaseModel):
    rev: int
    answers: dict[str, str]
