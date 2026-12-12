"""SQLAlchemy models shared by SQLite and D1."""

from sqlalchemy import (
    CheckConstraint, ForeignKey, ForeignKeyConstraint, Index, Text, func,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    pass


class FormRecord(Base):
    __tablename__ = "forms"

    id: Mapped[str] = mapped_column(Text, primary_key=True)
    draft: Mapped[int]
    published: Mapped[int | None]

    # A new form is inserted just before its first version in the same transaction.
    __table_args__ = (
        ForeignKeyConstraint(
            ["id", "draft"], ["versions.form_id", "versions.rev"],
            deferrable=True, initially="DEFERRED",
        ),
        ForeignKeyConstraint(["id", "published"], ["versions.form_id", "versions.rev"]),
    )


class FormVersion(Base):
    __tablename__ = "versions"

    form_id: Mapped[str] = mapped_column(
        Text, ForeignKey("forms.id", ondelete="CASCADE"), primary_key=True
    )
    rev: Mapped[int] = mapped_column(primary_key=True)
    definition: Mapped[str] = mapped_column(Text)
    submissions: Mapped[list["SubmissionRecord"]] = relationship(passive_deletes=True)

    __table_args__ = (CheckConstraint("json_valid(definition)"),)


class SubmissionRecord(Base):
    __tablename__ = "submissions"

    id: Mapped[int] = mapped_column(primary_key=True)
    form_id: Mapped[str] = mapped_column(Text)
    rev: Mapped[int]
    created: Mapped[str] = mapped_column(Text, server_default=func.current_timestamp())
    answers: Mapped[list["Answer"]] = relationship(cascade="all, delete-orphan")

    __table_args__ = (
        ForeignKeyConstraint(
            ["form_id", "rev"], ["versions.form_id", "versions.rev"], ondelete="CASCADE"
        ),
        Index("by_form", "form_id", "id"),
    )


class Answer(Base):
    __tablename__ = "answers"

    submission: Mapped[int] = mapped_column(
        ForeignKey("submissions.id", ondelete="CASCADE"), primary_key=True
    )
    question: Mapped[str] = mapped_column(Text, primary_key=True)
    value: Mapped[str] = mapped_column(Text)


class SubmissionContext(Base):
    """Optional, coarse attribution for a submission. No IP or user agent stored."""

    __tablename__ = "submission_context"

    submission: Mapped[int] = mapped_column(
        ForeignKey("submissions.id", ondelete="CASCADE"), primary_key=True
    )
    country: Mapped[str | None] = mapped_column(Text)
    device: Mapped[str] = mapped_column(Text)
    platform: Mapped[str] = mapped_column(Text)
    browser: Mapped[str] = mapped_column(Text)
