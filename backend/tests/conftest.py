import os
from pathlib import Path
import pytest
from fastapi.testclient import TestClient


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_TEST_DB", str(tmp_path / "isolated.sqlite"))
    from app import db

    db.engine = None
    from app.main import app
    from app.seed import seed

    e = db.make_engine(Path(os.environ["ACCOUNTABLE_TEST_DB"]), db.TEST_KEY)
    db.engine = e
    db.initialize(e)
    seed(e, reset=True)
    with TestClient(app) as c:
        yield c
    e.dispose()
    db.engine = None
