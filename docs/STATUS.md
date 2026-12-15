# Project status

## Documentation

`docs/spec.md` is the current product specification and source of truth. Change-specific intent and implementation plans live under `docs/changes/<branch name>/`; the MVP planning documents are in `docs/changes/mvp/`.

## Quality checks

Run `npm run check` for frontend lint/format and type checks, backend Ruff and ty checks, Gitleaks, unit tests with at least 80% line/statement coverage, and end-to-end tests. Use `npm run check:quick` to omit the end-to-end suite. Run `npm run format` to apply Prettier and Ruff formatting.

Run `npm run hooks:install` to install the Lefthook pre-commit hook. It formats staged files, then checks frontend/backend lint and types plus Gitleaks; it skips tests. Run `npm run test:hooks` to test the Codex hook policies. Codex project hooks are in `.codex/hooks.json`; review and trust them in Codex's hook UI before use. The stop hook runs `npm run check:quick` and blocks only once per turn. The pre-tool hook blocks operations that target `.env`.

## Implementation

The MVP workflows are implemented: Dashboard, Organizations, Contacts, Deals, Pipeline, record details, activity timelines, and follow-ups. Data persists in an SQLCipher encrypted SQLite database. Stage transitions and their history activities commit together. The app binds both services to loopback, uses bundled brand fonts, and does not need a network connection after installation.

The chosen visual reference is `docs/mockups/01-calm-focus.html`. Deal close probabilities are New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, and Lost 0%. The dashboard shows the last six calendar months, with a revenue line chart, won-deal bar chart, and open pipeline by stage. Tables use TanStack Table, charts use Recharts, and the pipeline uses dnd-kit.

## Setup and run

Requirements: Node.js 24 or later, Python 3.12 or later, and uv. Install JavaScript packages once with `npm install`, then run:

```sh
npm run dev
```

Open `http://127.0.0.1:5173`. The API listens on `127.0.0.1:8000`. The first start creates the database and sample records. The normal data file is `%USERPROFILE%\.accountable\accountable.db` on Windows and `~/.accountable/accountable.db` on macOS/Linux. Its encryption key is stored by the operating system keychain.

Reset the database to sample data with `npm run seed`. This command replaces the current CRM records.

## Backups and key recovery

Backups are encrypted SQLCipher database files. Back up to a separate location:

```sh
npm run backup -- "D:\Backups\accountable.db"
```

Restore a backup with:

```sh
npm run restore -- "D:\Backups\accountable.db"
```

The backup uses the key held in the current OS keychain. Keep a recovery copy of that key separate from the database and its backups. On the original computer, print it with `npm run key:export` and store it in a password manager or another protected offline location. Do not put it beside a backup. If the OS keychain is lost, restore the key on the replacement keychain with `npm run key:recover`; the command prompts for the recovery key without echoing it. Then restore the encrypted database backup. Without the key, the database and backups cannot be decrypted.

The Windows adapter uses Windows Credential Manager; macOS uses Keychain; Linux requires a working Secret Service keychain (such as GNOME Keyring or KWallet). Startup fails closed when the matching secure keychain backend is not available. The current implementation was run and tested on Windows; macOS and Linux keychain setup has not been exercised in this environment.

## Tests

Run all proof suites with:

```sh
npm test
```

This runs Vitest, pytest, then Playwright Test with installed Google Chrome. The browser runner starts and stops its own loopback servers and uses a unique encrypted database under `e2e/.data`. Backend tests require an explicit isolated database path and refuse the normal user data directory. Unit and browser proofs passed on Windows during implementation. A visual check was made of the dashboard and pipeline screenshots in `test-results/`.

The automated proof covers formatting and calculations, API errors, persistence and deletion rules, stage history, follow-ups, encryption and backup/restore, and a Chrome workflow that creates records, logs an activity, moves a deal, and verifies persistence. A full manual salesperson review of every acceptance criterion and visual inspection of every screen remains to be completed before calling the MVP fully accepted.
# CI workflow

Added a push workflow at `.github/workflows/ci.yml`. It scans the repository with Gitleaks before setting up Node.js and uv, runs `npm run check`, and uploads the Playwright report when that check fails.

