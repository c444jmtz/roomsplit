# PROGRESS.md — RoomSplit

Tracks completed work for the RoomSplit v0.1.0 project.

## Status legend

- `[ ]` Not started
- `[~]` In progress
- `[x]` Done

## Current milestone

**v0.1.0** — Multi-page RoomSplit dashboard (equal/custom/percentage splits, individual repayments, localStorage, static hosting)

## Planning / docs

- [x] Read `PROMPT.md` and proposed project plan.
- [x] Accepted the 8 proposed defaults with clarifications.
- [x] Wrote `SPEC.md` (includes original scope sentence at top).
- [x] Wrote `AGENTS.md` (includes constraints and workflow safety rules).
- [x] Wrote `TASKS.md` (ordered implementation checklist).
- [x] Wrote `PROGRESS.md` (this tracker).

## Issue 1 — Project scaffold and planning docs (browser verification pending)

- [x] Update `README.md` for local HTTP server setup, tests, and v0.1.0 note.
- [x] Create base static files (`index.html`, `styles.css`, `js/app.js`).
- [x] Add minimal app shell sections (roommates, add expense, expense history, balances/settlement).
- [x] Add `package.json` with `"type": "module"` and a `node --test` script (no dependencies).
- [x] Add `tests/app-shell.test.js` for shell structure, local-only assets, responsive CSS, and version rendering.
- [x] Confirmed scaffold tests pass via provided `node --test` output (6 passing).
- [ ] Verify local HTTP server load (no console errors). **Requires human execution.**

## Issue 2 — Money/split calculation logic with tests (complete)

- [x] Implement `js/logic.js` pure calculation functions.
- [x] Implement deterministic equal-split remainder rule.
- [x] Implement net balance and simplified settlement calculations.
- [x] Add `tests/logic.test.js` for parsing, formatting, splits, balances, settlement, and invalid input.
- [x] Confirmed all 27 scaffold and logic tests pass via the provided `node --test` output.

## Issue 3 — LocalStorage persistence layer (complete)

- [x] Implement `js/storage.js` (versioned key, safe load/save/clear).
- [x] Handle corrupt/missing stored data safely.
- [x] Add `tests/storage.test.js` for normalization, corrupt-data fallback, persistence helpers, and storage errors.
- [x] Confirmed all storage tests pass via the provided `node --test` output (42 total passing).

## Issue 4 — Expense entry, roommate management, and history UI (implementation complete; browser verification pending)

- [x] Add pure `js/state.js` helpers for adding roommates/expenses, deleting expenses, and newest-first ordering.
- [x] Implement roommate list management UI with empty and duplicate-name validation.
- [x] Implement add-expense form with description, amount, payer, and participant controls.
- [x] Wire submit handling to cent-based validation, persistence, and re-rendering.
- [x] Render expense history newest first with per-person split amounts and an empty state.
- [x] Implement immediate expense deletion with persistence.
- [x] Show inline `role="alert"` validation messages and focus the invalid field.
- [x] Add form labels, fieldset/legend semantics, submit buttons, and a live status region for accessibility.
- [x] Add `tests/state.test.js` for validation, normalization, unique IDs, ordering, deletion, and calculation integration.
- [x] Extend `tests/app-shell.test.js` for form controls, labels, alerts, and browser-guarded initialization.
- [x] Confirmed state/app-shell coverage passes via the provided `node --test` output (56 total passing).
- [ ] Manually verify add/delete flows in the browser. **Requires human execution; shell access is restricted.**

## Issue 5 — Settlement summary, reset, polish, CI, and release prep (implementation complete; browser verification pending)

- [x] Render net balances and simplified "who owes whom" summary.
- [x] Implement confirmed "Clear all data" reset button (two-step confirmation with cancel/focus handling).
- [x] Responsive/minimalist UI polish and empty states.
- [x] Add GitHub Actions workflow for `node --test`.
- [x] Extend app-shell tests for settlement/reset markup and CI workflow presence.
- [x] Extend app-shell tests for the live status region and reset-confirmation accessibility attributes.
- [x] Update README/spec/docs for QA checklist and release status notes.
- [x] Fixed brittle app-shell reset-button assertions to be attribute-order independent (test-only; no product behavior change).
- [x] Added static app-shell checks for unique element ids and `app.js` DOM references (test-only; no product behavior change).
- [x] Confirmed automated tests pass. Final human-run `node --test` in Git Bash reports 89 passing, 0 failing, 0 skipped, 0 cancelled (882.5631 ms), including the static-wiring checks.
- [ ] Perform manual smoke test (add, delete, reset-confirm, refresh persistence, mobile/desktop layout). **Requires human execution; shell access is restricted.**
- [ ] Mark v0.1.0 ready/released. **Blocked on human browser smoke-test verification.**

## Issue 6 — Custom and percentage splits (implementation complete; browser verification pending)

- [x] Added `js/splits.js` for custom amounts, percentage basis points, deterministic largest-remainder allocation, and stored split normalization.
- [x] Extended expense creation with optional `split` metadata; equal expenses retain the legacy stored shape.
- [x] Added `updateExpenseSplit` for split-only editing with locked identity fields.
- [x] Added split-mode controls, dynamic allocation rows, and allocated/remaining summaries to the expense form.
- [x] Added `tests/splits.test.js`, including the $4,440 rent example and percentage rounding.
- [x] Rerun `node --test`. Covered by the final human-run suite (89 passing, 0 failing).
- [ ] Manually verify custom/percentage split entry and split editing. **Requires human execution.**

## Issue 7 — Individual debt repayments (implementation complete; browser verification pending)

- [x] Added `js/payments.js` for direct expense debts, full/partial repayments, duplicate/overpayment checks, reversal, and normalization.
- [x] Added optional persisted `payments` history with backward-compatible behavior when older data has no payments.
- [x] Added Mark as Paid controls, payment history, and Delete payment controls.
- [x] Applied payments to net balances while keeping direct debts and simplified settlement suggestions separate.
- [x] Blocked expense deletion and split editing when recorded payments exist.
- [x] Added `tests/payments.test.js` for partial/full repayment, isolation, overpayment, duplicate prevention, reversal, and migration.
- [x] Rerun `node --test`. Covered by the final human-run suite (89 passing, 0 failing).
- [ ] Manually verify repayment, reversal, persistence, and mobile layout. **Requires human execution.**

## Issue 8 — Multi-page financial dashboard redesign (implementation complete; browser verification pending)

- [x] Split the single page into four static pages: Dashboard (`index.html`), Expenses (`expenses.html`), Roommates (`roommates.html`), and Payments (`payments.html`).
- [x] Added `js/nav.js` for the shared navigation model, inline SVG icons, active-page rendering, desktop sidebar, and mobile bottom navigation.
- [x] Added `js/ui.js` for shared date/money formatting, dialog helpers, announcements, messages, and storage warnings.
- [x] Moved page-specific wiring into `js/pages/dashboard.js`, `js/pages/expenses.js`, `js/pages/roommates.js`, and `js/pages/payments.js`; `js/app.js` is now a shared bootstrap.
- [x] Moved expense entry/split editing and payment recording into native accessible dialogs.
- [x] Added dashboard metrics, outstanding balances, recent activity, quick links, roommate summaries, and payment settlement suggestions.
- [x] Restyled the app with the requested warm editorial palette, lowercase `roomsplit.` wordmark, restrained borders/rounding, and responsive layouts.
- [x] Preserved the shared calculation, split, payment, state, and storage modules and the single `roomsplit:v1` localStorage record.
- [x] Updated `styles.css`, `favicon.svg`, `index.html`, and the three new page files.
- [x] Rebuilt `tests/app-shell.test.js` around page structure, navigation, active-page state, controller wiring, and dependency-free assets.
- [x] Updated `README.md`, `SPEC.md`, `TASKS.md`, and `PROGRESS.md`.
- [x] Rerun `node --test`. Confirmed by human-run `node --test` in Git Bash: 89 passing, 0 failing, 0 skipped, 0 cancelled (882.5631 ms).
- [ ] Manually verify navigation, dialogs, cross-page persistence, reset, and mobile layout in a browser over HTTP. **Requires human execution.**

## Dashboard navigation cleanup (implementation complete; browser verification pending)

- [x] Removed the redundant Expenses, Roommates, and Payments quick-navigation cards from the dashboard content.
- [x] Kept the desktop sidebar and mobile bottom navigation as the page-navigation entry points.
- [x] Preserved dashboard metrics, balances, recent activity, and all existing functionality.
- [x] Removed the unused quick-link styles and increased spacing below the metric grid.
- [x] Updated the dashboard shell test and the README/SPEC dashboard descriptions.
- [ ] Manually verify the dashboard layout at narrow and wide widths. **Requires human execution.**

## Notes / decisions log

- 2026-12-09: Accepted defaults: roommate list UI, deterministic remainder allocation (sorted names), simplified net settlement, integer cents, `$0.00` formatting, timestamp for ordering, no external deps.
- 2026-12-09: Clarifications accepted: include expense deletion + confirmed reset button; use local HTTP server (not `file://`); add GitHub Actions in Issue 5; initial release `v0.1.0`; never commit secrets/credentials; explain commands before executing them.
- 2026-12-09: Implementation not started (planning/docs only, per instruction).
- 2026-12-09: Completed Issue 1 scaffold: README, semantic app shell with four sections, responsive minimalist styles, version-rendering module, and scaffold tests. `package.json` exists only to enable ES modules with Node's test runner and has no dependencies.
- 2026-12-09: Updated `SPEC.md` project structure for `favicon.svg` and `package.json`; added local favicon link to avoid a missing-icon request during manual checks.
- 2026-12-09: Completed Issue 2 logic: `js/logic.js` parses `$`/comma amounts to integer cents, formats `$0.00`, splits equally with sorted-name remainder allocation, calculates net balances, and generates deterministic simplified settlement payments. Added `tests/logic.test.js`; execution still requires human verification because shell access is restricted.
- 2026-12-09: Calculation design: the roommate list is authoritative, so `calculateNetBalances` rejects expenses that reference unknown payer/participant names. Issue 3 storage normalization must drop or repair such records before calculation.
- 2026-12-09: Completed Issue 3 storage: persisted state uses key `roomsplit:v1` and shape `{ version: 1, roommates, expenses }`. Normalization trims and deduplicates names, repairs missing/duplicate expense IDs deterministically, defaults invalid timestamps to `0`, and drops expenses with invalid amounts, missing descriptions, unknown payer/participant references, or empty participant lists. Load/save/clear catch unavailable or blocked storage and return an empty state/`false`.
- 2026-12-09: Added `tests/storage.test.js` covering normalization, corrupt JSON fallback, serialization round-trips, namespaced persistence, clear behavior, storage errors, and compatibility with balance/settlement calculations. Execution still requires human verification because shell access is restricted.
- 2026-12-09: Confirmed Issue 3 storage tests pass via the provided `node --test` output (42 total passing).
- 2026-12-09: Completed Issue 4 UI: added pure `js/state.js` helpers; roommate and expense forms with inline validation, focus handling, and accessible labels/legends; newest-first expense history with per-person split amounts; immediate expense deletion; localStorage persistence and a save-failure warning; and a live status region. Added `tests/state.test.js` and extended `tests/app-shell.test.js` for the new controls. Settlement rendering and reset remain in Issue 5.
- 2026-12-09: Reviewed the existing codebase for the next unfinished task (Issue 5). Settlement rendering, simplified "who owes whom" output, confirmed reset, responsive polish, empty states, README QA/CI notes, and `.github/workflows/test.yml` are already present. No code changes were needed; the remaining work is human verification and release marking.
- 2026-12-09: Added a small test hardening pass for the existing Issue 5 UI: `tests/app-shell.test.js` now checks the polite status region and reset-confirmation accessibility attributes (`aria-expanded`, `aria-controls`, confirm/cancel button types). No production code or docs behavior changed. I could not run `node --test` in this environment because shell access is restricted.
- 2026-12-09: The provided test run showed 55 passing / 1 failing: the reset confirm/cancel assertions assumed `id` appeared before `type="button"` in the markup, while the HTML has `type` first. Updated those assertions to check both attributes within the same `<button>` tag regardless of order. Markup and app behavior are unchanged; no external tools or dependencies used. Rerun of `node --test` is still required by a human.
- 2026-12-09: Reviewed the codebase against the next unfinished checklist item. The previously-reported brittle app-shell test was already fixed in source, and the provided `node --test` output confirms 56 passing / 0 failing. No product code or automated tests were changed in this pass because the remaining Issue 1/4/5 items are manual browser verification and release marking, which require human execution in this environment (shell access is restricted). Updated task/progress docs to record the passing test output and the remaining human-only verification.
- 2026-12-09: Added two static checks to `tests/app-shell.test.js`: all `id` attributes in `index.html` are unique, and every `#id` selector used by `js/app.js` resolves to an element in the markup (with `data-app-version` still present). This guards the DOM wiring that would otherwise only be caught by the pending browser smoke test. No product code changed; the new tests have not been executed here and v0.1.0 was not marked released because acceptance still depends on human verification.
- 2026-12-09: Reviewed the codebase for the next unfinished task. Issues 1–5 implementation is present (scaffold, pure logic, storage normalization/persistence, roommate/expense UI, deletion, balances/settlement, confirmed reset, responsive styles, CI workflow, and automated tests). No code changes were made because the remaining checklist items require human execution in this environment (shell access is restricted): rerun `node --test` to include the newer static-wiring checks and perform the browser smoke test over HTTP.
- 2026-12-09: The provided `node --test` output now reports 58 passing / 0 failing tests, including the static-wiring checks. Updated TASKS/PROGRESS to record that confirmation. No code or test files were changed; the remaining unfinished items are manual browser smoke-test verification and release marking.
- 2026-12-09: Implemented Feature 1 (custom/percentage splits) in `js/splits.js`, `js/state.js`, `js/storage.js`, `js/logic.js`, and the expense form. Equal expenses keep their legacy shape; percentage allocations use integer basis points and deterministic largest-remainder rounding. Added split editing with locked amount/participants.
- 2026-12-09: Implemented Feature 2 (individual repayments) in `js/payments.js` with optional `payments` history, expense-specific outstanding debts, partial/full Mark as Paid controls, reversal, and migration-safe normalization. Payments adjust net balances but remain distinct from direct expense debts and simplified settlement suggestions. Settled expenses cannot be deleted or split-edited.
- 2026-12-09: Duplicate repayment protection treats an identical payer/recipient/expense/amount submission within 10 seconds as the same action, which blocks accidental double-clicks while still allowing separate identical partial repayments later. Stored normalization continues to drop exact duplicate payment records and repair duplicate payment ids.
- 2026-12-09: Added `tests/splits.test.js` and `tests/payments.test.js` plus static markup checks. These tests were later included in the human-run automated suite (see final verification note).
- 2026-12-09: Redesigned the UI into four connected pages with a shared sidebar/mobile navigation component, page controllers, native dialogs, and the requested editorial palette. Calculation/split/payment/state/storage modules and the single localStorage record were preserved. Static page-shell and navigation tests were rewritten; their execution was later confirmed by the human-run suite.
- 2026-12-09: Corrected the payments-page copy assertion in `tests/app-shell.test.js` so it matches the wrapped HTML text (`settlement suggestions stay separate`) and separately checks the settlement list's `aria-label`. Test-only change; no product behavior changed.
- 2026-12-09: Final automated verification completed by the user in Git Bash with `node --test`: 89 tests passed, 0 failed, 0 skipped, 0 cancelled; total execution time 882.5631 ms. No application code or tests were changed for this verification. Manual browser verification remains pending.
- 2026-12-09: Removed the duplicate quick-navigation cards from the dashboard content because the desktop sidebar and mobile bottom navigation already provide those links. Removed the orphaned quick-card CSS, increased the metric-grid bottom spacing, updated the dashboard shell test, and corrected the README/SPEC dashboard descriptions. Automated tests were updated but not executed in this environment; manual layout verification remains pending.

## Verification status

- [x] Automated tests: human-run `node --test` in Git Bash reports 89 passing, 0 failing, 0 skipped, 0 cancelled (882.5631 ms).
- [ ] Manual browser verification: run `python -m http.server 8000`, open `http://localhost:8000`, and confirm there are no console errors, all four pages load, the desktop sidebar and mobile bottom navigation work, the active page is highlighted, and the version shows `v0.1.0`.
- [ ] Confirm navigation preserves data (add a roommate on Roommates, then use the Expenses dialog), dialogs open/close correctly, and the layout is usable at narrow and wide viewport widths.
- [ ] Manually verify: add roommates; add equal/custom/percentage expenses; confirm invalid allocations are blocked and the $4,440 rent split stores $1,600/$1,500/$1,340; edit a split; record partial and full payments; confirm unrelated debts stay unchanged; delete a payment; confirm settled expenses cannot be deleted or split-edited; confirm balances/settlement update; refresh and confirm persistence; reset with confirmation.

## Next action

Automated tests are confirmed passing. Perform the manual browser smoke test over a local HTTP server. Mark `v0.1.0` ready/released in docs if acceptance criteria pass. No application code changes are pending.
