import sqlite3
from datetime import datetime, timezone
from pathlib import Path

from sqlalchemy import JSON, String, create_engine, event
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker
from sqlalchemy.pool import NullPool


def now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds")


class Base(DeclarativeBase):
    pass


class Record(Base):
    __tablename__ = "classifications"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    timestamp: Mapped[str] = mapped_column(index=True, default=now)
    image_name: Mapped[str]
    original_filename: Mapped[str]
    source: Mapped[str]
    predicted_category: Mapped[str] = mapped_column(index=True)
    confidence: Mapped[float]
    top_predictions: Mapped[list] = mapped_column(JSON)
    destination: Mapped[str]
    inference_ms: Mapped[float]
    model_version: Mapped[str]
    sorting_status: Mapped[str] = mapped_column(index=True, default="pending")
    manual_review: Mapped[bool]
    corrected_category: Mapped[str | None]
    completed_at: Mapped[str | None]
    request_digest: Mapped[str]


def open_database(path: Path):
    engine = create_engine(
        "sqlite://",
        poolclass=NullPool,
        creator=lambda: sqlite3.connect(path, timeout=15, check_same_thread=False),
    )

    @event.listens_for(engine, "connect")
    def configure(connection, _):
        connection.execute("PRAGMA journal_mode=WAL")

    Base.metadata.create_all(engine)
    return engine, sessionmaker(engine, expire_on_commit=False)
