"""FastAPI owns the engine. Each SQLite request gets a short-lived ORM session."""

import os
from contextlib import asynccontextmanager, closing
from pathlib import Path

from fastapi import FastAPI, Request
from sqlalchemy import Engine, URL, create_engine, event
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from .d1 import D1
from .models import Base
from .seed import seed

DEFAULT_PATH = Path(__file__).parent.parent / "forms.db"
Database = Session | D1


def create_sqlite_engine(path=None) -> Engine:
    filename = str(path or os.getenv("DB_PATH", DEFAULT_PATH))
    # In-memory databases live on one connection, including during tests.
    options = {"poolclass": StaticPool} if filename == ":memory:" else {}
    engine = create_engine(
        URL.create("sqlite", database=filename),
        connect_args={"check_same_thread": False},
        **options,
    )

    @event.listens_for(engine, "connect")
    def configure_sqlite(connection, _):
        connection.isolation_level = None
        connection.execute("PRAGMA foreign_keys=ON")

    @event.listens_for(engine, "begin")
    def begin_transaction(connection):
        # Reserve the writer before checking the revision, so two saves cannot race.
        writing = connection.get_execution_options().get("writing", False)
        connection.exec_driver_sql("BEGIN IMMEDIATE" if writing else "BEGIN")

    return engine


def initialize_sqlite(engine: Engine):
    writer = engine.execution_options(writing=True)
    Base.metadata.create_all(writer)
    with Session(writer) as session, session.begin():
        connection = session.connection()
        if connection.exec_driver_sql("PRAGMA user_version").scalar_one() == 0:
            seed(session)
            connection.exec_driver_sql("PRAGMA user_version=1")


@asynccontextmanager
async def lifespan(app: FastAPI):
    provider = os.getenv("DB_PROVIDER", "sqlite")
    if provider == "d1":
        with closing(D1()) as client:
            client.check_connection()
            app.state.cloud = client
            yield
    elif provider == "sqlite":
        app.state.cloud = None
        engine = create_sqlite_engine()
        try:
            initialize_sqlite(engine)
            app.state.engine = engine
            yield
        finally:
            engine.dispose()
    else:
        raise ValueError("DB_PROVIDER must be sqlite or d1")


def database(request: Request):
    cloud = request.app.state.cloud
    if cloud is not None:
        yield cloud
        return

    engine = request.app.state.engine
    if request.method in {"POST", "PUT", "DELETE"}:
        engine = engine.execution_options(writing=True)
    with Session(engine) as session:
        yield session
