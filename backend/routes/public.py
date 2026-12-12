"""Respondents may read and answer only the published version."""

from fastapi import APIRouter, Depends, HTTPException, Request

# from ..database import repository
# from ..database.connection import Database, database
# from ..schemas import Form, Submission
# from ..services.validation import validate_answers
# from ..services.attribution import submission_context


from database import repository
from database.connection import Database, database
from schemas import Form, Submission
from services.validation import validate_answers
from services.attribution import submission_context

router = APIRouter(prefix="/api/public", tags=["Respondents"])


@router.get("/{key}")
def get_public_form(key: str, db: Database = Depends(database)):
    return repository.published_form(db, key)


@router.post("/{key}")
def submit(key: str, data: Submission, db: Database = Depends(database), request: Request = None):
    live = repository.published_form(db, key)
    if data.rev != live["rev"]:
        raise HTTPException(409, "This form changed. Please reload.")

    answers = validate_answers(Form(**live), data.answers)
    repository.save_response(db, key, data.rev, answers, submission_context(request))
    return True
