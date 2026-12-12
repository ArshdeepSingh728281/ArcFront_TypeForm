"""Generate a proposal without saving or publishing it."""

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

# from ..schemas import Form
# from ..services.ai import generate_form
# from ..services.ai_limits import AILimiter
# from ..services.insights import AnalyticsReport, summarize

from schemas import Form, SuggestedDesign
from services.design import suggest_design
from services.ai import generate_form
from services.ai_limits import AILimiter
from services.insights import AnalyticsReport, summarize

router = APIRouter(prefix="/api/ai", tags=["AI"])
limiter = AILimiter()


class FormPrompt(BaseModel):
    prompt: str = Field(min_length=1, max_length=2000)
    form: Form | None = None


@router.post("/generate", response_model=Form)
async def generate(request: FormPrompt, connection: Request):
    prompt = request.prompt.strip()
    if not prompt:
        raise HTTPException(422, "Describe the form or changes you want.")

    client = connection.client.host if connection.client else "unknown"
    with limiter.acquire(client):
        return await generate_form(prompt, request.form)


@router.post("/summary")
async def summary(report: AnalyticsReport, connection: Request):
    client = connection.client.host if connection.client else "unknown"
    with limiter.acquire(client):
        return {"summary": await summarize(report)}


class DesignPrompt(BaseModel):
    form: Form
    prompt: str = Field(default="", max_length=500)


@router.post("/design", response_model=SuggestedDesign)
async def design(request: DesignPrompt, connection: Request):
    client = connection.client.host if connection.client else "unknown"
    with limiter.acquire(client):
        return await suggest_design(request.form, request.prompt)
