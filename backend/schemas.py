"""Request models shared by the API and database seed data."""

from typing import Annotated, Literal

from pydantic import BaseModel, Field, model_validator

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
    aiGenerated: bool = False
    background: Color
    end: Color
    ink: Color
    accent: Color
    gradient: bool
    angle: int = Field(ge=0, le=360)
    font: Literal["Classic", "Modern", "Editorial", "Literary", "Friendly", "Mono"]


Theme = Literal["Blue", "Forest", "Plum", "Sand", "Midnight", "Rose", "Lagoon", "Sunrise", "Aurora"]


class SuggestedDesign(BaseModel):
    theme: Theme
    design: Design

    @model_validator(mode="before")
    @classmethod
    def normalize_ai_style(cls, value):
        if not isinstance(value, dict) or not isinstance(value.get("design"), dict):
            return value
        style = value["design"].copy()
        families = {
            "arial": "Classic", "system-ui": "Modern", "georgia": "Editorial",
            "times new roman": "Literary", "trebuchet ms": "Friendly", "consolas": "Mono",
        }
        font = style.get("font")
        if isinstance(font, str):
            style["font"] = families.get(font.lower(), font)
        stops = style.get("background")
        if isinstance(stops, list) and len(stops) == 2:
            style["background"], style["end"] = stops
        return {**value, "design": style}

    @model_validator(mode="after")
    def ensure_gradient(self):
        # Only suggestions are normalized. Manual designs can stay solid.
        d = self.design
        d.aiGenerated = True
        d.gradient = True
        def rgb(color):
            return [int(color[i:i+2], 16) for i in (1, 3, 5)]

        start = rgb(d.background)
        if max(abs(a-b) for a, b in zip(start, rgb(d.end))) < 16:
            # Tint the second stop toward the chosen accent.
            stop = [round(0.8*a + 0.2*b) for a, b in zip(start, rgb(d.accent))]
            if max(abs(a-b) for a, b in zip(start, stop)) < 16:
                stop = [v + 24 if v < 128 else v - 24 for v in start]
            d.end = "#" + "".join(f"{v:02x}" for v in stop)
        return self

    @classmethod
    def fallback(cls):
        return cls(theme="Blue", design=Design(
            background="#FFFFFF", end="#DCEAFF", ink="#172134", accent="#2351A2",
            gradient=True, angle=135, font="Classic",
        ))


class Form(BaseModel):
    title: str = Field(max_length=120)
    questions: list[Question] = Field(max_length=100)
    design: Design | None = None
    theme: Theme = "Blue"
    ending: str = Field(default="Thanks for your feedback!",max_length=500)


class Submission(BaseModel):
    rev: int
    answers: dict[str, str]
