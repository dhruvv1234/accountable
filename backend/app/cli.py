import argparse
import getpass
import shutil
from pathlib import Path
import keyring
from .db import (
    get_engine,
    database_path,
    encryption_key,
    initialize,
    make_engine,
    require_secure_keyring,
)
from .seed import seed


def backup_database(destination: Path):
    source = database_path()
    destination = destination.expanduser().resolve()
    if destination == source:
        raise ValueError("backup path must differ from the live database")
    get_engine().dispose()
    destination.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(source, destination)


def restore_database(source: Path):
    source = source.expanduser().resolve()
    target = database_path()
    if source == target:
        raise ValueError("restore source must differ from the live database")
    if not source.is_file():
        raise FileNotFoundError("backup file does not exist")
    validator = make_engine(source)
    try:
        with validator.connect() as connection:
            connection.exec_driver_sql(
                "select count(*) from sqlite_master"
            ).scalar_one()
    finally:
        validator.dispose()
    get_engine().dispose()
    target.parent.mkdir(parents=True, exist_ok=True)
    staging = target.with_suffix(target.suffix + ".restore")
    shutil.copy2(source, staging)
    staging.replace(target)
    from .db import engine

    if engine:
        engine.dispose()
    initialize()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "command", choices=["seed", "backup", "restore", "export-key", "recover-key"]
    )
    parser.add_argument("path", nargs="?")
    args = parser.parse_args()
    if args.command == "export-key":
        print(encryption_key())
        return
    if args.command == "recover-key":
        require_secure_keyring()
        candidate = getpass.getpass("Enter the 64-character recovery key: ").strip()
        if len(candidate) != 64:
            parser.error("recovery key must be 64 hexadecimal characters")
        try:
            int(candidate, 16)
        except ValueError:
            parser.error("recovery key must be 64 hexadecimal characters")
        try:
            keyring.set_password("Accountable", "database-key", candidate)
        except Exception as exc:
            parser.error(f"Could not store key in the operating system keychain: {exc}")
        print("Recovery key stored in the operating system keychain.")
        return
    if args.command == "seed":
        seed(reset=True)
        print("Sample data restored.")
        return
    if not args.path:
        parser.error("provide a backup file path")
    source = Path(args.path).expanduser().resolve()
    if args.command == "backup":
        try:
            backup_database(source)
        except ValueError as exc:
            parser.error(str(exc))
        print(f"Encrypted backup written to {source}")
    else:
        try:
            restore_database(source)
        except (ValueError, FileNotFoundError) as exc:
            parser.error(str(exc))
        print("Backup restored.")


if __name__ == "__main__":
    main()
