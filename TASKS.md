# TASKS.md — RoomSplit implementation checklist

Ordered checklist for building RoomSplit v0.1.0. Complete items in order unless a dependency clearly allows a small parallel split.

## Issue 1 — Project scaffold and planning docs (implementation complete; verification pending)
- [x] Confirm planning docs exist and match agreed scope (`SPEC.md`, `AGENTS.md`).
- [x] Create `TASKS.md` (this checklist) and `PROGRESS.md` (status tracker).
- [x] Update `README.md` with project description, local HTTP server setup, test command, and v0.1.0 note.
- [x] Create base static files: `index.html`, `styles.css`, `js/app.js`.
- [x] Add minimal app shell sections (roommates, add expense, expense history, balances/settlement).
- [ ] Verify the page loads in a browser via local HTTP server with no console errors. **Requires human execution; shell access is restricted.**
- [x] Confirm no external dependencies/build tools were added.
- [x] Add scaffold checks (`tests/app-shell.test.js`) for app shell structure, local assets, and version rendering.
- [x] Run `node --test` and confirm scaffold tests pass. Confirmed via provided output (6 passing).

## Issue 2 — Money/split calculation logic with tests (complete)
- [x] Create `js/logic.js` with pure, DOM-free functions.
- [x] Implement currency parsing/normalization to integer cents.
- [x] Implement cents-to-display formatting (`$0.00`).
- [x] Implement equal split with deterministic remainder allocation (sorted participant names; first `remainder` get +1 cent).
- [x] Implement net balance calculation per person.
- [x] Implement simplified net settlement calculation ("who owes whom").
- [x] Add Node built-in tests (`tests/logic.test.js`) for happy paths and edge cases.
- [x] Run `node --test` and confirm all tests pass. Confirmed via provided output (27 passing).

## Issue 3 — LocalStorage persistence layer (complete)
- [x] Create `js/storage.js` with namespaced storage key (`roomsplit:v1`).
- [x] Define versioned data shape (`{ version, roommates, expenses }`) for roommates and expenses.
- [x] Implement safe load/save/clear helpers.
- [x] Handle missing/corrupt JSON gracefully (fallback to empty/default state, no crash).
- [x] Add normalization/validation helpers for stored data (pure/testable where possible).
- [x] Add tests (`tests/storage.test.js`) for storage normalization/serialization behavior.
- [x] Run `node --test` and confirm all tests pass. Confirmed via provided output (42 passing, including storage tests).

## Issue 4 — Expense entry, roommate management, and history UI (implementation complete; browser verification pending)
- [x] Build roommate list UI (add roommate; prevent empty/duplicate names as appropriate).
- [x] Build add-expense form (description, amount, payer, participants).
- [x] Wire form submission to validation, cent-based logic, and storage.
- [x] Render expense history list with clear empty state.
- [x] Implement expense deletion with immediate recalculation and persistence.
- [x] Show inline validation/error messages for invalid input.
- [x] Ensure keyboard usability and basic accessibility (labels, focus, semantic markup).
- [ ] Manually verify add/delete flows in browser (served via local HTTP server). **Requires human execution; shell access is restricted.**

## Issue 5 — Settlement summary, reset, polish, CI, and release prep (implementation complete; browser verification pending)
- [x] Render net balances per person.
- [x] Render simplified settlement summary ("who owes whom") with concrete amounts.
- [x] Add confirmed "Clear all data" reset button (confirmation required before clearing).
- [x] Polish responsive/mobile layout and minimalist styling.
- [x] Add/verify empty states and user-friendly messaging for no data/corrupt-reset cases.
- [x] Add GitHub Actions workflow (`.github/workflows/test.yml`) to run `node --test` on push and pull request.
- [x] Update `README.md` with manual QA checklist, local HTTP server instructions, and CI/test notes.
- [x] Extend `tests/app-shell.test.js` with status-region and reset-confirmation accessibility checks.
- [x] Fix brittle reset-button markup assertions to be attribute-order independent (no behavior change).
- [x] Add static app-shell checks for unique element ids and `app.js` DOM references (test-only; no behavior change).
- [x] Confirm the final automated suite passes. Human-run `node --test` in Git Bash reports 89 passing, 0 failing, 0 skipped, 0 cancelled (882.5631 ms).
- [ ] Perform manual smoke test (add, delete, reset-confirm, refresh persistence, mobile/desktop layout). **Requires human execution; shell access is restricted.**
- [ ] Mark v0.1.0 as ready/released in docs once acceptance criteria are met. **Blocked on human browser smoke-test verification.**

## Issue 6 — Custom and percentage splits (implementation complete; browser verification pending)
- [x] Add pure `js/splits.js` parsing, validation, deterministic percentage rounding, and stored-split normalization.
- [x] Extend expense state with optional split metadata while preserving legacy equal expenses.
- [x] Add split editing for existing expenses with locked amount/participants.
- [x] Add dynamic custom/percentage allocation inputs and allocated/remaining summary in the UI.
- [x] Store all split amounts as integer cents and validate totals before submission.
- [x] Add tests for custom splits, the $4,440 rent example, percentage rounding, split editing, and migration.
- [x] Run `node --test` after the split changes. Covered by the final human-run suite (89 passing, 0 failing).
- [ ] Manually verify equal/custom/percentage splits and split editing in a browser over HTTP. **Requires human execution.**

## Issue 7 — Individual debt repayments (implementation complete; browser verification pending)
- [x] Add pure `js/payments.js` debt calculation, repayment validation, history ordering, reversal, and normalization.
- [x] Add optional persisted `payments` history with backward-compatible migration for existing stored data.
- [x] Add full/partial Mark as Paid controls and payment history UI.
- [x] Apply repayments to net balances while keeping direct expense debts and simplified settlement suggestions distinct.
- [x] Block expense deletion/split editing when recorded payments exist.
- [x] Add tests for partial/full repayments, overpayment/duplicate prevention, reversal, unrelated-debt isolation, and migration.
- [x] Run `node --test` after the payment changes. Covered by the final human-run suite (89 passing, 0 failing).
- [ ] Manually verify repayment, reversal, refresh persistence, and mobile layout in a browser over HTTP. **Requires human execution.**

## Issue 8 — Multi-page financial dashboard redesign (implementation complete; browser verification pending)
- [x] Replace the single page with four static pages: Dashboard (`index.html`), Expenses (`expenses.html`), Roommates (`roommates.html`), and Payments (`payments.html`).
- [x] Add shared navigation (`js/nav.js`) with inline SVG icons, desktop sidebar, mobile bottom bar, relative links, and active-page highlighting.
- [x] Add shared UI helpers (`js/ui.js`) for money/date formatting, messages, dialogs, and persistence warnings.
- [x] Add page controllers under `js/pages/` while keeping the existing calculation, split, payment, state, and storage modules shared and behaviorally unchanged.
- [x] Move expense entry/split editing and payment recording into native dialogs.
- [x] Add dashboard totals, outstanding balances, recent transactions, and quick navigation.
- [x] Add roommate balances/obligations and move the confirmed "Clear all data" reset to the Roommates page.
- [x] Add visual redesign tokens (`#F7F7F2`, `#183C32`, `#DCE8DF`, `#202522`), lowercase `roomsplit.` wordmark, responsive layouts, and empty states.
- [x] Keep one localStorage data source so navigation does not lose data.
- [x] Update `tests/app-shell.test.js` for page structure, shared navigation, active-page rendering, controller-to-page DOM wiring, and dependency-free assets.
- [x] Update `README.md`, `SPEC.md`, `TASKS.md`, and `PROGRESS.md`.
- [x] Run `node --test` after the redesign. Confirmed by human-run `node --test` in Git Bash: 89 passing, 0 failing, 0 skipped, 0 cancelled (882.5631 ms).
- [ ] Manually verify all four pages, navigation, dialogs, cross-page persistence, reset, and responsive layouts in a browser over HTTP. **Requires human execution.**

## Cross-cutting checks (every issue/PR)
- [x] Keep solution vanilla (HTML/CSS/JS only), static, and GitHub Pages compatible.
- [x] Keep money calculations in integer cents.
- [x] No external dependencies added.
- [x] No secrets or credentials committed.
- [x] Explain commands before executing them.
- [x] Update `PROGRESS.md` when tasks are completed.

## Review note (2026-12-09)
- Issues 6 and 7 add custom/percentage splits and individual repayments. The full automated suite has since been run by a human in Git Bash: 89 passing, 0 failing, 0 skipped, 0 cancelled (882.5631 ms).
- Issue 8 restructures the UI into four connected pages with shared navigation and dialogs while preserving the existing calculation/storage behavior. Automated page/navigation tests are included in the passing suite. Remaining work is the manual browser smoke test over a local HTTP server; then mark v0.1.0 ready if acceptance criteria pass.
