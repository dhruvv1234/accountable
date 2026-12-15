# Accountable MVP Implementation Plan

## Files that change

- `package.json`, `package-lock.json`, `frontend/package.json`, and frontend build configuration: npm workspace, cross-platform `dev`, `test`, and `seed` scripts, dependencies, and Vite setup.
- `frontend/src/` and `frontend/index.html`: React application shell, navigation, API client, shared UI, organization/contact/deal tables and detail views, activity timelines and forms, pipeline board, dashboard, brand styling, and Vitest unit tests.
- `backend/pyproject.toml`, `backend/uv.lock`, and `backend/` application files: FastAPI app, SQLAlchemy Core schema and data access, API routes, validation and business rules, sample-data seed/reset, encryption/keychain handling, backup/restore commands, and pytest unit tests.
- `e2e/` and Playwright configuration: app startup, isolated test database, browser setup using installed Google Chrome, and end-to-end workflow tests.
- Root/backend configuration as needed for local paths, loopback-only binding, development startup, and test isolation.
- `docs/STATUS.md`: documented run/reset and backup/restore/recovery commands, supported platform details, and current completion status.
- Do not change `README.md`; it is the course guide. Keep implementation within the MVP scope in `docs/intent.md` and `docs/spec.md`.

## Order of work

### Phase 1: Resolve design decisions and establish the app shell

1. Confirm the encryption format, Windows/macOS/Linux keychain support, backup behavior, and recovery process before implementing persistence. Define and document the default close probability for each pipeline stage.
2. Select mature table, chart, and drag-and-drop libraries. Choose dashboard chart encodings and date ranges using the mockup selected for implementation.
3. Set up the root npm workspace, React/Vite frontend, FastAPI backend, and one cross-platform local startup command. Bind services to loopback only.
4. Build the navigation shell, shared feedback states, brand tokens, and desktop page foundation; bundle fonts/assets so the app works offline after setup.

### Phase 2: Build persistence, security, seed data, and API

1. Define SQLAlchemy Core tables and constraints for organizations, contacts, deals, and activities, including relationships, stage-change history, and persisted pipeline ordering.
2. Implement database encryption and operating-system keychain integration, with explicit test database configuration that cannot target user data.
3. Add realistic sample data and repeatable initialization/reset behavior for `npm run seed`.
4. Implement validated JSON API endpoints and shared rules for CRUD, linked-record deletion blocking, stage/probability changes, ordering, expected revenue, overdue deals, activity timelines, follow-ups, and dashboard aggregates.
5. Implement encrypted backup and restore, then document supported platforms and key recovery steps.

### Phase 3: Implement CRM records and activity workflows

1. Build searchable, sortable organization, contact, and deal tables with create/edit forms and confirmed deletion that explains linked-record consequences.
2. Add contact status filters and detail views showing linked records and newest-first activity timelines.
3. Add activity create/edit/delete, follow-up scheduling and completion, and automatic stage-change activity entries.
4. Cover loading, empty, validation, and API/persistence error states across these workflows.

### Phase 4: Implement pipeline and dashboard

1. Build the six fixed-stage pipeline board with cross-column moves, within-column reorder, stable persisted positions, and deal creation in a chosen column.
2. Show total and probability-weighted expected revenue for open deals on the board and each column; exclude Won and Lost and update totals immediately after a move.
3. Mark overdue open deals in both the deal table and pipeline. Ensure every stage transition creates one timeline entry and appears in dashboard recent activity.
4. Build monthly won deals/revenue, open pipeline totals, stage value visualization, recent activity, and upcoming/overdue follow-ups. Include a line chart, bar chart, and pipeline visualization.
5. Compare screens with the chosen mockup and brand guidance, refining desktop readability, chart labels, contrast, and keyboard access.

### Phase 5: Verify end to end and hand off

1. Run the unit and end-to-end proof listed below using isolated test data, and address failures.
2. Start the app with its documented command and exercise every acceptance criterion in a real browser. Inspect each screen and confirm there are no browser console errors.
3. Verify refresh/restart persistence, sample reset, backup/restore, key recovery instructions, offline use after setup, and loopback-only access.
4. Update `docs/STATUS.md` with exact commands, supported-platform details, completed capabilities, and any remaining gaps. Complete the MVP only when the acceptance criteria in `docs/spec.md` are met.

## Risks

- **Encryption and keychain differences:** Windows, macOS, and Linux have different key stores and recovery behavior. Resolve support and recovery expectations before implementation; never fall back silently to an unprotected key file.
- **SQLite encryption and temporary files:** Encryption must cover the active database and backups, including journals or temporary artifacts. Confirm compatibility with SQLAlchemy Core and reliable backup/restore.
- **Test isolation:** A test configuration could mutate real user data. Make test database paths explicit and verify tests fail safely when isolated storage is not configured.
- **Pipeline ordering:** Drops within or across columns can create duplicate or unstable positions. Specify deterministic insertion/reordering behavior and verify it survives refresh.
- **Calculation consistency:** Dashboard, pipeline, and API totals can diverge around probability changes, closed deals, dates, or rounding. Centralize calculation rules and test shared scenarios.
- **Relationships and deletion:** UI-only checks could allow orphaned records. Enforce linked-record constraints in backend/database behavior as well as showing clear UI explanations.
- **Stage transition atomicity:** A stage update and its history activity must commit together to avoid missing or duplicate entries after a failure or retry.
- **Dates and time zones:** Local date boundaries affect monthly totals and due/overdue follow-ups. Define storage/comparison rules and test boundary cases.
- **Visual clarity and accessibility:** Dense charts and columns may be hard to scan on laptop screens. Validate labels, contrast, keyboard operation, and desktop resizing.
- **Offline requirement:** Runtime downloads would break offline use. Bundle required assets and verify operation without network access after setup.

## Proof

### Frontend unit tests (Vitest)

- Shared formatting for USD amounts, percentages, dates, overdue labels, and empty values.
- Search, sorting, and contact status filtering for populated and empty datasets.
- Form validation and create/edit/delete states, including linked-record deletion explanations.
- API client handling for successful responses, validation errors, server errors, and loading/empty states.
- Dashboard calculations/view models for monthly wins and revenue, open pipeline value, expected revenue, stage values, recent activity, and upcoming/overdue follow-ups.
- Pipeline calculations and view models for closed-deal exclusion, stage probabilities, late-deal labels, and stable ordering after drops.
- Newest-first activity timeline and follow-up completion presentation.

### Backend unit tests (pytest)

- SQLAlchemy Core persistence, validation, and relationships for each record type.
- CRUD, search/sort, contact status filtering, and linked-record deletion blocking.
- Stage transitions, default and manually overridden probabilities, persisted ordering, and atomic history activity creation.
- Pipeline/dashboard calculations, including Won/Lost exclusion, expected revenue, monthly aggregation, rounding, and date boundaries.
- Activity create/edit/delete, timeline ordering, follow-up due/overdue status, and completion.
- Sample data coverage and repeatable seed/reset behavior.
- Encryption/keychain adapters, encrypted backup/restore round trips, missing/wrong-key failures, and checks for plaintext artifacts at rest.
- Test database isolation, loopback-only service binding, and API validation/error behavior.

### End-to-end tests (Playwright Test with installed Google Chrome)

- Start the app and verify a populated dashboard and sample records across all five sections.
- Create, search, sort, edit, and delete organizations, contacts, and deals; verify confirmation and linked-record deletion blocking.
- Filter contacts by each status and inspect details, linked records, and newest-first timelines.
- Create, edit, and delete notes, calls, and emails on contacts/deals; schedule and complete follow-ups and verify dashboard state.
- Move deals between and within pipeline columns; verify stage, probability, order, totals, and persistence after reload.
- Create a deal directly in a column and verify its initial stage; verify late-deal indicators in the table and board.
- Verify each stage transition creates one timeline item and recent-activity entry, including Won and Lost.
- Change deals and follow-ups and verify dashboard charts and figures update to match.
- Verify persistence across refresh and application restart, then reset the isolated database to sample data.
- Back up and restore isolated test data and verify the restored records.
- Capture browser console errors during workflows; additionally complete a manual visual review of every screen against the chosen mockup and brand guidance.
