"""Initialize an empty D1 database. Never replace existing application data."""

import argparse
import json
import sqlite3
from pathlib import Path

# from .database.d1 import D1

from database.d1 import D1
from database.connection import create_sqlite_engine, initialize_sqlite
from database.models import Base, SubmissionContext


from sqlalchemy.dialects import sqlite
from sqlalchemy.schema import CreateIndex, CreateTable

# from .database.connection import create_sqlite_engine, initialize_sqlite
# from .database.models import Base, SubmissionContext

WRITES = (Path(__file__).parent / "database/writes.sql").read_text("utf8")

IMPORT = (Path(__file__).parent / "database/import.sql").read_text("utf8")
CONTEXT = (Path(__file__).parent / "database/context.sql").read_text("utf8")


def read_snapshot(source):
    engine = None
    if source:
        db = sqlite3.connect(Path(source).resolve().as_uri() + "?mode=ro", uri=True)
    else:
        engine = create_sqlite_engine(":memory:")
        initialize_sqlite(engine)
        db = engine.raw_connection()

    try:
        db.execute("BEGIN")
        snapshot = {}
        tables = {row[0] for row in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        for name in Base.metadata.tables:
            if name == "submission_context" and name not in tables:
                snapshot[name] = []
                continue
            cursor = db.execute(f"SELECT * FROM {name} ORDER BY rowid")
            columns = [column[0] for column in cursor.description]
            snapshot[name] = [dict(zip(columns, row)) for row in cursor]
        return snapshot
    finally:
        db.close()
        if engine is not None:
            engine.dispose()


def create_schema(remote):
    dialect = sqlite.dialect()
    for table in Base.metadata.tables.values():
        remote.execute(str(CreateTable(table, if_not_exists=True).compile(dialect=dialect)))
        for index in table.indexes:
            remote.execute(str(CreateIndex(index, if_not_exists=True).compile(dialect=dialect)))

    execute_script(remote, "\n".join([WRITES, CONTEXT, IMPORT]))


def upgrade_context(remote):
    table = CreateTable(SubmissionContext.__table__, if_not_exists=True)
    remote.execute(str(table.compile(dialect=sqlite.dialect())))
    execute_script(remote, CONTEXT)


def execute_script(remote, sql):
    statement = ""
    for line in sql.splitlines(True):
        statement += line
        if sqlite3.complete_statement(statement):
            remote.execute(statement)
            statement = ""
    if statement.strip():
        raise ValueError("Incomplete D1 schema")


def initialize(remote, source):
    snapshot = read_snapshot(source)
    create_schema(remote)
    if remote.execute("SELECT id FROM forms LIMIT 1").fetchone():
        raise RuntimeError("D1 already contains forms. Import cancelled.")
    remote.execute("INSERT INTO initial_data VALUES (?)", (json.dumps(snapshot),))
    for table, expected in snapshot.items():
        actual = [dict(r) for r in remote.execute(f"SELECT * FROM {table} ORDER BY rowid")]
        if actual != expected:
            raise RuntimeError(f"Import verification failed for {table}")
        print(table, len(actual), "verified")
    remote.execute("DROP VIEW initial_data")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--from-sqlite")
    parser.add_argument("--upgrade-context", action="store_true")
    args = parser.parse_args()
    remote = D1()
    try:
        if args.upgrade_context:
            upgrade_context(remote)
        else:
            initialize(remote, args.from_sqlite)
    finally:
        remote.close()
