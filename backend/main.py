"""Application entry point for Uvicorn."""

# from pathlib import Path

from pathlib import Path
from dotenv import load_dotenv

load_dotenv(Path(__file__).with_name(".env"), override=False)

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

# from .database.connection import lifespan
from database.connection import lifespan
# from .routes import ai, forms, public
from routes import ai, forms, public

app = FastAPI(title="Arcform API", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000","https://arcforms.vercel.app"],
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Retry-After"],
)
app.include_router(forms.router)
app.include_router(public.router)
app.include_router(ai.router)

# Register the frontend last so it cannot shadow API endpoints.
static = Path(__file__).resolve().parents[1] / "frontend/nextapp/out"
if static.exists():
    app.mount("/", StaticFiles(directory=static, html=True))
