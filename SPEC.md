Roommates waste time manually calculating how much they owe each other for shared household expenses. The smallest useful version is a private, static dashboard that records shared expenses and automatically calculates who owes whom.

# RoomSplit — SPEC

## Scope
RoomSplit is a static, multi-page web dashboard that helps roommates record shared household expenses and automatically calculate who owes whom. The v0.1.0 release supports equal, custom-amount, and percentage splitting plus individual debt repayments, runs entirely in the browser, and persists data locally on the same device.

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
   - The app validates input and supports equal, custom-amount, and percentage splits.
   - Custom splits require each selected participant's exact amount to add up to the total.
   - Percentage splits use two-decimal percentages that must total 100%; leftover cents are assigned deterministically by largest fractional share, then sorted participant name.
   - Users can edit an existing expense's split method and allocations without changing its identity.
   - Money is handled internally as integer cents to avoid floating-point rounding errors.
   - When an equal split is not evenly divisible, extra cents are assigned deterministically by sorted participant name order (the first `remainder` participants receive +1 cent).

2. **View expense history and balances (with deletion)**
   - The app shows a list of recorded expenses (description, amount, payer, participants/split, and auto-added timestamp for ordering).
   - The app calculates each person's net balance (how much they paid vs. how much they owe).
   - Users can delete an expense; balances and summaries update automatically.
   - Expense data, split data, and roommate state persist in `localStorage` so they remain after refresh.

3. **See settlement summary and record repayments**
   - The app shows direct, expense-specific debts alongside simplified net settlement suggestions.
   - Users can record full or partial repayments for an outstanding expense-specific debt.
   - Each payment stores payer, recipient, amount, timestamp, and the related expense when applicable.
   - Payments reduce only the related obligation and the relevant net balances; unrelated roommates' debts do not change.
   - Users can delete an incorrectly recorded payment, which restores the outstanding debt.
   - Payments cannot exceed the outstanding debt, and an identical payment submitted again within a short window is rejected as a duplicate.
   - Expenses with recorded payments cannot be deleted or have their split edited until those payments are removed.
   - The app generates a clear “who owes whom” list based on overall net balances (simplified net settlement to reduce the number of payments).
   - The summary shows concrete payment amounts in a single currency display format (`$` with `0.00` formatting).
   - Users can clear all local data with a confirmation step (reset button) to recover from mistakes or start fresh.
   - The app remains usable on mobile and desktop with a responsive, minimalist interface.

## Pages and navigation
RoomSplit uses four connected static pages that share the same calculation modules, styles, and localStorage key:

1. **Dashboard** (`index.html`) — household expense total, outstanding balances, recent transactions, and quick links to the other pages.
2. **Expenses** (`expenses.html`) — expense history plus add, edit-split, delete, and split controls in a dialog.
3. **Roommates** (`roommates.html`) — household member management, individual net balances, open obligations, and the confirmed local-data reset.
4. **Payments** (`payments.html`) — outstanding expense debts, full and partial repayment controls, payment history, and simplified net settlement suggestions.

Shared navigation is rendered by `js/nav.js` with inline SVG icons. Desktop uses a persistent sidebar; mobile uses a fixed bottom navigation bar. The current page is highlighted with `aria-current="page"`, and every link uses a relative path so the app works from a GitHub Pages subpath. Because every page reads and writes the same versioned localStorage record, navigating between pages does not discard data.

Expense and payment entry use native `<dialog>` elements with accessible labels and focusable close/cancel controls.

## Exclusions (not in v0.1.0)
- No backend, user accounts, authentication, or multi-device sync
- No external APIs, databases, or LLM features
- No receipt uploads, categories, tags, or recurring expenses
- No editing of an expense's description, total, payer, or participant list (deletion and split editing are supported)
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

## Project structure
- `index.html` — dashboard page
- `expenses.html` — expense history and add/edit/delete controls
- `roommates.html` — household member management, balances, obligations, and reset
- `payments.html` — expense debts, repayment history, and simplified settlement
- `styles.css` — shared responsive editorial dashboard styles
- `favicon.svg` — local app icon
- `js/app.js` — shared browser bootstrap and version rendering
- `js/nav.js` — shared navigation model, inline SVG icons, and active-page rendering
- `js/ui.js` — shared formatting, dialog, message, and persistence helpers
- `js/pages/dashboard.js` — dashboard metrics, balances, and recent activity
- `js/pages/expenses.js` — expense form, split controls, history, and split editing
- `js/pages/roommates.js` — roommate management, summaries, and confirmed reset
- `js/pages/payments.js` — expense debts, repayments, history, and settlement suggestions
- `js/logic.js` — pure calculation/validation functions (testable in Node)
- `js/splits.js` — pure custom/percentage split parsing, validation, and deterministic rounding
- `js/payments.js` — pure repayment validation, debt tracking, reversal, and normalization
- `js/state.js` — pure roommate/expense state mutations and validation (testable in Node)
- `js/storage.js` — localStorage load/save/normalize helpers
- `package.json` — ES module/test-runner config only (no dependencies)
- `tests/*.test.js` — Node built-in test runner tests for pure logic, page structure, and navigation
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
- Tests focus on pure logic (amount parsing, cent conversion, equal/custom/percentage splits, remainder allocation, repayment validation, balance/settlement calculation, and data validation/normalization/migration), plus pure UI state operations and static page/navigation markup checks.
- Manual UI checks (documented in PRs/issues):
  - Navigate between all four pages with the sidebar and the mobile bottom navigation; confirm the active page is highlighted and relative links work.
  - Confirm data written on one page appears on the others without loss (for example, add a roommate on Roommates, then use that roommate in the Expenses dialog).
  - Add roommates and expenses using equal, custom, and percentage splits; confirm totals/balances/settlement
  - Edit an expense split and confirm validation blocks invalid allocations
  - Record a partial and full expense-specific repayment; confirm unrelated debts stay unchanged
  - Delete a payment and confirm the obligation returns
  - Confirm expenses with payments cannot be deleted or split-edited
  - Delete an expense and confirm recalculation
  - Use "Clear all data" and confirm the confirmation step works
  - Refresh each page and confirm localStorage persistence (including payments)
  - Verify the persistent desktop sidebar, mobile bottom navigation, dialogs, and narrow/wide layouts

## Security and repository hygiene
- Never commit secrets or credentials (API keys, tokens, passwords, `.env` secrets, or private keys).
- Use only local browser storage for app data; no external services.

## Versioning
- Initial release version: **v0.1.0** (first usable static release).

## Acceptance criteria for v0.1.0
- User can navigate the Dashboard, Expenses, Roommates, and Payments pages through working desktop sidebar and mobile bottom navigation, with the active page highlighted.
- Application data persists across page navigation and reloads through one shared localStorage record.
- User can add roommates and add a valid shared expense.
- App supports equal, custom-amount, and percentage splits using integer cents with deterministic remainder handling.
- App displays expense history, split editing, net balances, direct expense debts, and a simplified “who owes whom” summary.
- User can record full or partial expense-specific repayments, delete payments, delete an expense, and reset all local data (with confirmation).
- Data persists after page reload via localStorage and corrupt/legacy stored data is handled safely.
- App is usable on mobile and desktop, with deliberate empty states and responsive layouts.
- Core calculation/storage-normalization logic and the shared page/navigation shell are covered by `node --test` tests.
- GitHub Actions runs automated tests.
- Project runs as static files served by a local HTTP server / GitHub Pages with no external dependencies.
- No secrets or credentials are committed.
