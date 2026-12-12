"""Creator endpoints for drafts, publication and results."""

from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException

# from ..database import repository
# from ..database.connection import Database, database
# from ..schemas import Form, SaveAction
# from ..services.validation import validate_publication


from database import repository
from database.connection import Database, database
from schemas import Form, SaveAction
from services.validation import validate_publication

router = APIRouter(prefix="/api/forms", tags=["Forms"])


@router.get("")
def list_forms(db: Database = Depends(database)):
    return repository.list_forms(db)


@router.post("")
def create_form(form: Form, db: Database = Depends(database)):
    key = uuid4().hex
    repository.save_version(db, key, 0, None, form.model_dump_json())
    return {"id": key, "rev": 1, "published": None, "count": 0}


@router.delete("/{key}")
def delete_form(key: str, db: Database = Depends(database)):
    repository.delete_form(db, key)
    return True


@router.put("/{key}")
def save_form(key: str, rev: int, form: Form, action: SaveAction = "save",
              db: Database = Depends(database)):
    if action == "publish":
        validate_publication(form)

    current = repository.current_version(db, key, rev)
    if not current:
        raise HTTPException(409, "Form changed in another window. Reload before editing.")

    published = current["published"]
    if action == "publish":
        published = rev + 1
    elif action == "unpublish":
        published = None

    repository.save_version(db, key, rev, published, form.model_dump_json())
    return {"rev": rev + 1, "published": published}


@router.get("/{key}/responses")
def results(key: str, db: Database = Depends(database)):
    return repository.list_responses(db, key)
