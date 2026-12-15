# Accountable MVP Specification

## Concerns to resolve

- The intent specifies encryption at rest for the SQLite database and backups, with the key in the host operating system's keychain. `docs/STATUS.md` says this is a working assumption pending owner confirmation. Confirm the supported keychain and recovery behavior for Windows, macOS and Linux before implementation.
- The app is deliberately limited to the host computer. Verify the backend binds only to loopback interfaces and that the development setup does not expose it to the local network.
- The product is designed for a laptop or desktop in light mode. Phone layouts, dark mode, sign-in and multiple users are outside this MVP.

## Product overview

Accountable is a local-first sales CRM for a solo owner selling B2B services. It replaces scattered spreadsheets, inboxes and memory with one place to manage organizations, contacts, deals, activities and follow-ups. The MVP runs on the user's computer and keeps data between restarts. Its five primary areas are Dashboard, Organizations, Contacts, Deals and Pipeline.

## Users and scope

The only MVP user is a solo business owner using the application on the computer that runs it. There are no external integrations or other systems in scope. The MVP uses US dollars and a fixed sales pipeline.

Out of scope: accounts and authentication, multiple users, network access from other devices, mobile layouts, dark mode, AI features, integrations, other currencies, reports beyond the dashboard, tags, custom fields, user-defined pipeline stages, and data import or export.

## Information model

### Organization

Represents a company. Fields: name, website, industry and notes. An organization can have many contacts and deals. Its detail view shows its linked contacts and deals.

### Contact

Represents a person, including a lead or customer. Fields: name, email, phone, job title, organization and status. Status is one of Lead, Qualified or Customer. Leads are contacts with Lead status, not a separate record type. A contact detail view shows its organization and newest-first activity timeline.

### Deal

Represents a potential sale. Fields: name, organization, primary contact, stage, value in USD, probability of close, and expected or actual close date. Stages are New, Qualified, Proposal, Negotiation, Won and Lost. Stage changes set the stage's usual probability; a manually set probability remains until the deal changes stage. A deal detail view shows its fields and newest-first timeline.

### Activity

Represents a note, call or email associated with a contact or deal. Fields: type, related contact or deal, description, activity date, and optional follow-up date and completion status. Activities can be edited and deleted. A follow-up remains visible on the dashboard until marked done.

## Functional requirements

### Navigation and shared table behavior

- Provide the five primary areas: Dashboard, Organizations, Contacts, Deals and Pipeline.
- Organization, Contact and Deal tables provide search, sortable columns, record creation, and row-level edit and delete actions.
- Contacts can be filtered by status.
- Deletion always asks for confirmation and explains consequences. Deletion is blocked while linked records remain; an unlinked record can be deleted after confirmation.
- Detail views expose linked records as described in the information model.

### Dashboard

- Make the dashboard the landing page and summarize sales performance at a glance.
- Show deals won and revenue won month by month.
- Show the open pipeline's total value and expected revenue. Expected revenue is deal value multiplied by close probability.
- Show the value reaching each pipeline stage as a sales funnel or equivalent pipeline visualization.
- Show recent activity and upcoming or overdue follow-ups.
- Include at least one line chart, one bar chart and a pipeline visualization.
- Figures must reflect current data, including newly won deals and new follow-ups.

### Pipeline and deal behavior

- Display deals as cards in a board with one column for each fixed stage.
- Allow a card to be dragged between stages and reordered within its current stage. Its position after dropping anywhere in a column must persist across refreshes.
- Moving a deal updates its stage and applies the destination stage's usual probability. A probability manually changed after the move is retained until the next stage change.
- Allow deal creation directly in a pipeline column, initializing it at that stage.
- Show total value and expected revenue for open deals on the board and for each stage column. Update these figures immediately after a move.
- Won and Lost deals are not counted as open pipeline value or expected revenue.
- An open deal past its expected close date is visibly late in both the deal table and its pipeline card.
- Every stage change, including transitions to Won or Lost, creates an activity timeline entry describing the previous and new stages. It also appears in recent dashboard activity.

### Activities and follow-ups

- Users can create an activity from a contact or deal, select note, call or email, enter a description and date, and optionally set a follow-up date.
- Contact and deal timelines show associated activities newest first, including automatic stage-change entries.
- Users can edit or delete activities.
- Open follow-ups appear on the dashboard as upcoming or overdue tasks and remain there until completed.

### Sample data

- A new database is initialized with realistic sample data for a solo B2B services business.
- Sample data includes organizations in multiple industries, contacts in every status, deals in every stage, historic Won and Lost deals, future close dates, overdue deals, and activities with upcoming and overdue follow-ups.
- All five areas should look populated on first launch.

## Visual design

Follow Accountable's brand guidance in `community_contributions/jawahar/skills/brand/SKILL.md`.

- Use Instrument Sans for headings and body text, Instrument Serif sparingly for an accent, and JetBrains Mono for code, numbers and identifiers.
- Use Midnight (`#073B4C`) for ink on light backgrounds. Use Sea Green (`#06D6A0`), Marigold (`#FFC145`) and Coral (`#F78C6B`) for adjacent categories such as pipeline stages or chart series; use Cerulean (`#118AB2`) and Raspberry (`#EF476F`) for additional series or information and alerts.
- Use a light page background (`#F0F4F5`) with white panels and cards. Panels are rounded and have no outline. Avoid one-edge borders and top-of-page hairlines; avoid excessive gradients.
- Darken bright Sea Green and Marigold for small text on light backgrounds. Keep labels short, use plain business English, and always show a currency with monetary values.
- The interface should feel sharp, modern and professional, and be comfortable on laptop and desktop screens.

## Technical design and constraints

- Frontend: TypeScript, React and Vite in `frontend/`, on Node.js 26 (Node.js 24 or later is acceptable).
- Backend: Python 3.12, uv and FastAPI in `backend/`.
- The frontend communicates with the backend through a JSON API.
- Persist application data in a local SQLite database. Use SQLAlchemy Core and do not write raw SQL. Seed sample data when initializing a new database.
- Prefer mature, well-supported libraries for tables, charts and drag-and-drop behavior.
- Root npm scripts provide cross-platform commands: `npm run dev` starts the app, `npm test` runs all tests and fails on any failure, and `npm run seed` restores sample data.
- The app must work offline after setup, persist changes across browser refreshes and application restarts, and be accessible only from the host computer.
- Provide a documented way to back up and restore local data. Encrypt the database and backup files at rest, store the encryption key in the host operating system's keychain, and document recovery steps.
- Tests use a separate database so test runs cannot change the user's data. Frontend unit tests use Vitest; backend unit tests use pytest; end-to-end tests use Playwright Test with installed Google Chrome and start the app themselves.
- Leave `README.md` unchanged; it is the course guide. `docs/STATUS.md` documents how to run the app and records project status.

## Acceptance criteria

1. A non-technical user can start the app with the documented command, open it in a browser and land on a populated dashboard. Sample data appears throughout the app.
2. Organizations, contacts and deals can be created, searched, sorted, edited and deleted. Changes persist across refreshes and restarts. Deletion confirms consequences and is blocked while linked records remain. The seed command restores sample data.
3. Contacts can be filtered by status, and each record detail shows its linked records.
4. Pipeline cards can be moved between and within columns; their stage, probability, ordering and board totals persist and update correctly. Deals can be created in a chosen stage. Late deals are clearly marked in the table and on cards.
5. Activities and follow-ups appear in the correct newest-first timelines. Stage changes create timeline and recent-activity entries. Upcoming and overdue follow-ups remain on the dashboard until completed.
6. Dashboard figures match the underlying data and update when deals or follow-ups change.
7. Every screen follows the brand guidance. The dashboard includes the required line chart, bar chart and pipeline visualization.
8. Before declaring the MVP complete, exercise every section and required action end to end in a real browser, inspect each screen visually, and confirm there are no browser console errors. Automated tests are necessary but do not replace this review.
9. The user can back up and restore local data. Database and backup files are encrypted at rest, the key is stored in the host operating system's keychain, and recovery steps are documented.

## Resolved design decisions

- Use SQLCipher 4 through the cross-platform `sqlcipher3` DBAPI. Store the database passphrase in the operating system keychain through Python `keyring`; fail startup if a secure supported backend is unavailable. Windows uses Credential Manager, macOS uses Keychain, and Linux requires Secret Service. Recovery keys can be exported explicitly and restored through a hidden-input prompt; keep the recovery copy separate from encrypted data files.
- Use the Calm Focus mockup (`docs/mockups/01-calm-focus.html`). The dashboard charts monthly won revenue and won deal counts for the most recent six calendar months; the stage visualization shows open deal values and weighted expected revenue.
- Use TanStack Table for record tables, Recharts for dashboard charts, and dnd-kit for pipeline drag and drop.
- Default close probabilities: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%. A stage transition applies the destination default; a manual probability remains until the next stage transition.
