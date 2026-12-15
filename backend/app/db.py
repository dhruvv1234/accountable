"""Encrypted SQLCipher storage. Tests must explicitly provide their own database path."""

import os
import sys
from pathlib import Path
import keyring
from sqlalchemy import (
    MetaData,
    Table,
    Column,
    Integer,
    String,
    Text,
    Float,
    ForeignKey,
    create_engine,
)
from sqlalchemy.engine import Engine
from sqlcipher3 import dbapi2 as cipherdb

metadata = MetaData()
organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(160), nullable=False),
    Column("website", String(255), default=""),
    Column("industry", String(120), default=""),
    Column("notes", Text, default=""),
    Column("created_at", String(32), nullable=False),
)
contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(160), nullable=False),
    Column("email", String(255), default=""),
    Column("phone", String(80), default=""),
    Column("job_title", String(120), default=""),
    Column("status", String(20), nullable=False),
    Column("organization_id", ForeignKey("organizations.id", ondelete="RESTRICT")),
    Column("created_at", String(32), nullable=False),
)
deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(160), nullable=False),
    Column(
        "organization_id",
        ForeignKey("organizations.id", ondelete="RESTRICT"),
        nullable=False,
    ),
    Column("contact_id", ForeignKey("contacts.id", ondelete="RESTRICT")),
    Column("stage", String(24), nullable=False),
    Column("value", Integer, nullable=False),
    Column("probability", Float, nullable=False),
    Column("close_date", String(10), nullable=False),
    Column("position", Integer, nullable=False),
    Column("created_at", String(32), nullable=False),
)
activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("type", String(24), nullable=False),
    Column("contact_id", ForeignKey("contacts.id", ondelete="CASCADE")),
    Column("deal_id", ForeignKey("deals.id", ondelete="CASCADE")),
    Column("description", Text, nullable=False),
    Column("occurred_at", String(32), nullable=False),
    Column("follow_up_date", String(10)),
    Column("completed", Integer, nullable=False, default=0),
)
STAGES = ["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]
PROBABILITIES = {
    "New": 0.10,
    "Qualified": 0.25,
    "Proposal": 0.50,
    "Negotiation": 0.75,
    "Won": 1.0,
    "Lost": 0.0,
}
TEST_KEY = "accountable-isolated-test-key-never-user-data"


def database_path() -> Path:
    test_path = os.getenv("ACCOUNTABLE_TEST_DB")
    if os.getenv("PYTEST_CURRENT_TEST") and not test_path:
        raise RuntimeError(
            "Tests require ACCOUNTABLE_TEST_DB to point to an isolated database"
        )
    if test_path:
        candidate = Path(test_path).resolve()
        production_dir = Path(
            os.getenv("ACCOUNTABLE_DATA_DIR", Path.home() / ".accountable")
        ).resolve()
        if candidate == production_dir / "accountable.db" or candidate.is_relative_to(
            production_dir
        ):
            raise RuntimeError("Test database path cannot target the user database")
        return candidate
    return (
        Path(os.getenv("ACCOUNTABLE_DATA_DIR", Path.home() / ".accountable")).resolve()
        / "accountable.db"
    )


def require_secure_keyring():
    backend = keyring.get_keyring()
    module = type(backend).__module__.lower()
    if sys.platform == "win32":
        supported = "windows" in module
    elif sys.platform == "darwin":
        supported = "macos" in module or "darwin" in module
    elif sys.platform.startswith("linux"):
        supported = "secretservice" in module
    else:
        supported = False
    if not supported:
        raise RuntimeError(
            f"No supported OS keychain is available (selected backend: {module})"
        )


def encryption_key() -> str:
    if os.getenv("ACCOUNTABLE_TEST_DB"):
        return TEST_KEY
    require_secure_keyring()
    key = keyring.get_password("Accountable", "database-key")
    if not key:
        import secrets

        key = secrets.token_hex(32)
        try:
            keyring.set_password("Accountable", "database-key", key)
        except Exception:
            raise RuntimeError(
                "Could not store the database key in the operating system keychain"
            )
    return key


def make_engine(path: Path | None = None, key: str | None = None) -> Engine:
    path = path or database_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    secret = (key or encryption_key()).replace("'", "''")

    def connect():
        connection = getattr(cipherdb, "connect")(
            path.as_posix(), check_same_thread=False
        )
        connection.execute("PRAGMA key = '" + secret + "'")
        connection.execute("PRAGMA cipher_compatibility = 4")
        connection.execute("PRAGMA foreign_keys=ON")
        connection.execute("SELECT count(*) FROM sqlite_master").fetchone()
        return connection

    engine = create_engine("sqlite://", creator=connect, future=True)
    return engine


engine: Engine | None = None


def get_engine() -> Engine:
    global engine
    if engine is None:
        engine = make_engine()
    return engine


def initialize(target: Engine | None = None):
    target = target or get_engine()
    metadata.create_all(target)
