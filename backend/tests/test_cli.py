import sys

import pytest

from app import cli


def set_arguments(monkeypatch, *arguments):
    monkeypatch.setattr(sys, "argv", ["accountable", *arguments])


def test_export_key_prints_key(monkeypatch, capsys):
    set_arguments(monkeypatch, "export-key")
    monkeypatch.setattr(cli, "encryption_key", lambda: "test-key")

    cli.main()

    assert capsys.readouterr().out == "test-key\n"


def test_seed_command_resets_sample_data(monkeypatch, capsys):
    set_arguments(monkeypatch, "seed")
    calls = []
    monkeypatch.setattr(cli, "seed", lambda reset=False: calls.append(reset))

    cli.main()

    assert calls == [True]
    assert capsys.readouterr().out == "Sample data restored.\n"


def test_backup_command_reports_destination(monkeypatch, capsys, tmp_path):
    destination = tmp_path / "accountable.db"
    set_arguments(monkeypatch, "backup", str(destination))
    calls = []
    monkeypatch.setattr(cli, "backup_database", lambda path: calls.append(path))

    cli.main()

    assert calls == [destination.resolve()]
    assert (
        capsys.readouterr().out
        == f"Encrypted backup written to {destination.resolve()}\n"
    )


def test_backup_command_reports_missing_path(monkeypatch):
    set_arguments(monkeypatch, "backup")

    with pytest.raises(SystemExit):
        cli.main()


def test_recovery_key_is_saved_after_validation(monkeypatch, capsys):
    set_arguments(monkeypatch, "recover-key")
    key = "a" * 64
    saved = []
    monkeypatch.setattr(cli, "require_secure_keyring", lambda: None)
    monkeypatch.setattr(cli.getpass, "getpass", lambda _prompt: key)
    monkeypatch.setattr(cli.keyring, "set_password", lambda *args: saved.append(args))

    cli.main()

    assert saved == [("Accountable", "database-key", key)]
    assert "Recovery key stored" in capsys.readouterr().out


def test_recovery_key_rejects_bad_length(monkeypatch):
    set_arguments(monkeypatch, "recover-key")
    monkeypatch.setattr(cli, "require_secure_keyring", lambda: None)
    monkeypatch.setattr(cli.getpass, "getpass", lambda _prompt: "too short")

    with pytest.raises(SystemExit):
        cli.main()
