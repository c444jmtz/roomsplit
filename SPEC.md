Roommates waste time manually calculating how much they owe each other for shared household expenses. The smallest version is a single-page web application that records shared expenses and automatically calculates who owes whom.

# RoomSplit — SPEC

## Scope
RoomSplit is a single-page web application that helps roommates record shared household expenses and automatically calculate who owes whom. The smallest useful version (v0.1.0) supports equal splitting only, runs entirely in the browser, and persists data locally on the same device.

## Problem
Roommates often share costs such as rent, utilities, groceries, and supplies, but tracking these expenses manually is error-prone and time-consuming. People need a quick way to record what was paid and see a fair settlement without spreadsheets or accounts.

## Target users
- Roommates sharing an apartment or house
- Small households (2–6 people) splitting common expenses
- Users who want a simple, private, no-signup tool that works on desktop and mobile

## Core features (v1 / v0.1.0)
1. **Manage roommates and add shared expenses**
   - User maintains a simple roommate list (add names) to avoid typos and keep balances consistent.
   - User enters an expense description, total amount, payer, and selected participants.
   - The app validates input and splits the total equally among selected participants.
   - Money is handled internally as integer cents to avoid floating-point rounding errors.
   - When a split is not evenly divisible, extra cents are assigned deterministically by sorted participant name order (the first `remainder` participants receive +1 cent).

2. **View expense history and balances (with deletion)**
   - The app shows a list of recorded expenses (description, amount, payer, participants/split, and auto-added timestamp for ordering).
   - The app calculates each person's net balance (how much they paid vs. how much they owe).
   - Users can delete an expense; balances and summaries update automatically.
   - Expense data and roommate state persist in `localStorage` so they remain after refresh.

3. **See settlement summary and manage local data**
   - The app generates a clear “who owes whom” list based on overall net balances (simplified net settlement to reduce the number of payments).
   - The summary shows concrete payment amounts in a single currency display format (`$` with `0.00` formatting).
   - Users can clear all local data with a confirmation step (reset button) to recover from mistakes or start fresh.
   - The app remains usable on mobile and desktop with a responsive, minimalist interface.

## Exclusions (not in v0.1.0)
- No backend, user accounts, authentication, or multi-device sync
- No external APIs, databases, or LLM features
- No unequal/custom percentage splits
- No receipt uploads, categories, tags, or recurring expenses
- No expense editing (deletion is supported; editing is not)
- No currency conversion or multi-currency support
- No external dependencies or build tools

## Tech stack
- **Frontend:** Vanilla HTML, CSS, and JavaScript (ES modules)
- **Persistence:** Browser `localStorage` (namespaced, versioned data shape with safe fallback on corrupt data)
- **Money representation:** Integer cents (e.g., `$10.01` stored/calculated as `1001`)
- **Testing:** Built-in Node.js test runner (`node --test`)
- **CI:** GitHub Actions workflow to run automated tests
- **Hosting:** Static files compatible with GitHub Pages
- **Dependencies:** None (no npm runtime/dev dependencies)

## Project structure (planned)
- `index.html` — single-page app markup
- `styles.css` — responsive minimalist styles
- `js/app.js` — DOM wiring and rendering
- `js/logic.js` — pure calculation/validation functions (testable in Node)
- `js/storage.js` — localStorage load/save/normalize helpers
- `tests/*.test.js` — Node built-in test runner tests for pure logic
- `.github/workflows/test.yml` — GitHub Actions automated test workflow
- `SPEC.md`, `AGENTS.md`, `TASKS.md`, `PROGRESS.md`, `README.md` — project docs

## Setup
1. Clone the repository.
2. Open the project folder in a terminal.
3. Start a local HTTP server from the project root (do **not** open `index.html` directly via `file://`).
   - Example (Python installed): `python -m http.server 8000`
   - Then visit `http://localhost:8000` in a browser.
4. For GitHub Pages, publish the repository's static root (main branch/root) containing `index.html`.

No install step is required because there are no external dependencies.

## Testing
- Use the Node.js built-in test runner (no external test libraries).
- Run all tests locally:
  - `node --test`
- Automated tests also run in GitHub Actions on pushes/pull requests (configured in Issue 5).
- Tests focus on pure logic (amount parsing, cent conversion, equal split, remainder allocation, balance/settlement calculation, and data validation/normalization).
- Manual UI checks (documented in PRs/issues):
  - Add roommates and expenses; confirm totals/balances/settlement
  - Delete an expense and confirm recalculation
  - Use "Clear all data" and confirm the confirmation step works
  - Refresh page and confirm localStorage persistence
  - Verify mobile and desktop layout
  - Verify settlement amounts sum correctly

## Security and repository hygiene
- Never commit secrets or credentials (API keys, tokens, passwords, `.env` secrets, or private keys).
- Use only local browser storage for app data; no external services.

## Versioning
- Initial release version: **v0.1.0** (first usable static release).

## Acceptance criteria for v0.1.0
- User can add roommates and add a valid shared expense.
- App calculates equal splits using integer cents with deterministic remainder handling.
- App displays expense history, net balances, and a simplified “who owes whom” summary.
- User can delete an expense and reset all local data (with confirmation).
- Data persists after page reload via localStorage and corrupt stored data is handled safely.
- App is usable on mobile and desktop.
- Core calculation/storage-normalization logic is covered by `node --test` tests.
- GitHub Actions runs automated tests.
- Project runs as static files served by a local HTTP server / GitHub Pages with no external dependencies.
- No secrets or credentials are committed.
