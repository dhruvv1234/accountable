from app.db import STAGES, PROBABILITIES


def test_crud_search_filter_and_linked_delete(client):
    orgs = client.get("/api/organizations?search=Northstar").json()
    assert len(orgs) == 1
    org = orgs[0]
    assert client.delete(f"/api/organizations/{org['id']}").status_code == 409
    assert {x["status"] for x in client.get("/api/contacts?status=Lead").json()} == {
        "Lead"
    }
    created = client.post("/api/organizations", json={"name": "Unlinked"})
    assert created.status_code == 200
    assert client.delete(f"/api/organizations/{created.json()['id']}").json() == {
        "deleted": True
    }


def test_stage_probability_history_and_stable_position(client):
    deal = client.get("/api/deals").json()[0]
    changed = client.put(
        f"/api/deals/{deal['id']}", json={**deal, "stage": "Won", "probability": 0.2}
    )
    assert changed.status_code == 200, changed.text
    assert changed.json()["probability"] == 1.0
    timeline = client.get(f"/api/deals/{deal['id']}/detail").json()["activities"]
    assert timeline[0]["description"] == f"Moved from {deal['stage']} to Won"
    assert (
        client.put(
            f"/api/deals/{deal['id']}", json={**changed.json(), "position": 7}
        ).json()["position"]
        == 7
    )
    assert STAGES == list(PROBABILITIES)


def test_dashboard_excludes_closed_and_followups_are_classified(client):
    response = client.get("/api/dashboard")
    assert response.status_code == 200, response.text
    data = response.json()
    assert data["openValue"] == sum(
        x["value"]
        for x in client.get("/api/deals").json()
        if x["stage"] not in {"Won", "Lost"}
    )
    assert len(data["stages"]) == 4
    assert any("overdue" in f for f in data["followUps"])


def test_api_rejects_invalid_stage_and_deletion(client):
    deal = client.get("/api/deals").json()[0]
    assert (
        client.put(
            f"/api/deals/{deal['id']}", json={**deal, "stage": "Maybe"}
        ).status_code
        == 422
    )


def test_activities_followups_and_newest_first(client):
    contact = client.get("/api/contacts").json()[0]
    older = client.post(
        "/api/activities",
        json={
            "type": "note",
            "contact_id": contact["id"],
            "description": "Older item",
            "occurred_at": "2099-01-01T09:00:00",
            "follow_up_date": "2099-01-03",
        },
    )
    newer = client.post(
        "/api/activities",
        json={
            "type": "call",
            "contact_id": contact["id"],
            "description": "Newest item",
            "occurred_at": "2099-01-02T09:00:00",
            "follow_up_date": "2099-01-04",
        },
    )
    assert older.status_code == newer.status_code == 200
    timeline = client.get(f"/api/contacts/{contact['id']}/detail").json()["activities"]
    assert [a["description"] for a in timeline[:2]] == ["Newest item", "Older item"]
    assert any(
        x["id"] == newer.json()["id"]
        for x in client.get("/api/dashboard").json()["followUps"]
    )
    updated = client.put(
        f"/api/activities/{newer.json()['id']}",
        json={**newer.json(), "completed": True},
    )
    assert updated.status_code == 200 and updated.json()["completed"] is True
    assert client.delete(f"/api/activities/{older.json()['id']}").status_code == 200


def test_sample_reset_is_repeatable_and_has_every_stage(client):
    first = client.get("/api/deals").json()
    assert {d["stage"] for d in first} == set(STAGES)
    assert {c["status"] for c in client.get("/api/contacts").json()} == {
        "Lead",
        "Qualified",
        "Customer",
    }
    client.post("/api/organizations", json={"name": "Temporary"})
    from app.seed import seed
    from app.db import get_engine

    seed(get_engine(), reset=True)
    assert len(client.get("/api/organizations").json()) == 5
    assert len(client.get("/api/deals").json()) == 6


def test_database_is_encrypted_and_wrong_key_fails(tmp_path):
    from app.db import make_engine, initialize, TEST_KEY

    db = tmp_path / "encrypted.db"
    engine = make_engine(db, TEST_KEY)
    initialize(engine)
    engine.dispose()
    contents = db.read_bytes()
    assert contents[:16] != b"SQLite format 3\x00"
    assert b"organizations" not in contents
    bad = make_engine(db, "incorrect-key")
    import pytest

    with pytest.raises(Exception):
        with bad.connect() as connection:
            connection.exec_driver_sql("select count(*) from sqlite_master")
    bad.dispose()


def test_encrypted_backup_restore_round_trip(client, tmp_path):
    from app.cli import backup_database, restore_database

    backup = tmp_path / "accountable-backup.db"
    client.post("/api/organizations", json={"name": "Before backup"})
    backup_database(backup)
    assert backup.read_bytes()[:16] != b"SQLite format 3\x00"
    client.post("/api/organizations", json={"name": "After backup"})
    restore_database(backup)
    names = {x["name"] for x in client.get("/api/organizations").json()}
    assert "Before backup" in names and "After backup" not in names


def test_search_sort_relationship_details_and_monthly_boundaries(client):
    deals = client.get("/api/deals?sort=value&direction=desc").json()
    assert deals[0]["value"] >= deals[-1]["value"]
    assert deals[0]["organization_name"]
    contact = client.get("/api/contacts").json()[0]
    detail = client.get(f"/api/contacts/{contact['id']}/detail").json()
    assert detail["organization"] and detail["deals"]
    dashboard = client.get("/api/dashboard").json()
    november = next(m for m in dashboard["monthly"] if m["month"] == "2026-11")
    assert november == {"month": "2026-11", "count": 1, "revenue": 52000}


def test_test_database_cannot_target_user_database(tmp_path, monkeypatch):
    import pytest
    from app.db import database_path

    user_dir = tmp_path / "user-data"
    monkeypatch.setenv("ACCOUNTABLE_DATA_DIR", str(user_dir))
    monkeypatch.setenv("ACCOUNTABLE_TEST_DB", str(user_dir / "accountable.db"))
    with pytest.raises(RuntimeError, match="cannot target the user database"):
        database_path()


def test_service_binds_to_loopback_only():
    import json
    from pathlib import Path

    scripts = json.loads(Path("package.json").read_text())["scripts"]
    assert "--host 127.0.0.1" in scripts["dev:api"]


def test_record_and_activity_payload_validation(client):
    assert (
        client.post(
            "/api/organizations", json={"website": "https://example.com"}
        ).status_code
        == 422
    )
    assert (
        client.post(
            "/api/activities",
            json={
                "type": "note",
                "description": "No parent",
                "occurred_at": "2026-12-14T12:00:00",
            },
        ).status_code
        == 422
    )
    contact = client.get("/api/contacts").json()[0]
    assert (
        client.post(
            "/api/activities",
            json={
                "type": "fax",
                "contact_id": contact["id"],
                "description": "Bad type",
                "occurred_at": "2026-12-14T12:00:00",
            },
        ).status_code
        == 422
    )


def test_keychain_adapter_fails_closed_and_stores_random_key(monkeypatch):
    import pytest
    from app import db

    monkeypatch.delenv("ACCOUNTABLE_TEST_DB", raising=False)

    class UnsafeBackend:
        pass

    monkeypatch.setattr(db.keyring, "get_keyring", lambda: UnsafeBackend())
    with pytest.raises(RuntimeError, match="No supported OS keychain"):
        db.require_secure_keyring()
    monkeypatch.setattr(db, "require_secure_keyring", lambda: None)
    stored = {}
    monkeypatch.setattr(
        db.keyring, "get_password", lambda service, user: stored.get((service, user))
    )
    monkeypatch.setattr(
        db.keyring,
        "set_password",
        lambda service, user, value: stored.__setitem__((service, user), value),
    )
    value = db.encryption_key()
    assert len(value) == 64 and stored[("Accountable", "database-key")] == value
