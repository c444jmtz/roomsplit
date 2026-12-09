# TASKS.md — RoomSplit implementation checklist

Ordered checklist for building RoomSplit v0.1.0. Complete items in order unless a dependency clearly allows a small parallel split.

## Issue 1 — Project scaffold and planning docs
- [ ] Confirm planning docs exist and match agreed scope (`SPEC.md`, `AGENTS.md`).
- [ ] Create `TASKS.md` (this checklist) and `PROGRESS.md` (status tracker).
- [ ] Update `README.md` with project description, local HTTP server setup, test command, and v0.1.0 note.
- [ ] Create base static files: `index.html`, `styles.css`, `js/app.js`.
- [ ] Add minimal app shell sections (roommates, add expense, expense history, balances/settlement).
- [ ] Verify the page loads in a browser via local HTTP server with no console errors.
- [ ] Confirm no external dependencies/build tools were added.

## Issue 2 — Money/split calculation logic with tests
- [ ] Create `js/logic.js` with pure, DOM-free functions.
- [ ] Implement currency parsing/normalization to integer cents.
- [ ] Implement cents-to-display formatting (`$0.00`).
- [ ] Implement equal split with deterministic remainder allocation (sorted participant names; first `remainder` get +1 cent).
- [ ] Implement net balance calculation per person.
- [ ] Implement simplified net settlement calculation ("who owes whom").
- [ ] Add Node built-in tests (`tests/logic.test.js` or similar) for happy paths and edge cases.
- [ ] Run `node --test` and confirm all tests pass.

## Issue 3 — LocalStorage persistence layer
- [ ] Create `js/storage.js` with namespaced storage key (e.g., `roomsplit:v1`).
- [ ] Define versioned data shape for roommates and expenses.
- [ ] Implement safe load/save/clear helpers.
- [ ] Handle missing/corrupt JSON gracefully (fallback to empty/default state, no crash).
- [ ] Add normalization/validation helpers for stored data (pure/testable where possible).
- [ ] Add tests for storage normalization/serialization behavior.
- [ ] Run `node --test` and confirm all tests pass.

## Issue 4 — Expense entry, roommate management, and history UI
- [ ] Build roommate list UI (add roommate; prevent empty/duplicate names as appropriate).
- [ ] Build add-expense form (description, amount, payer, participants).
- [ ] Wire form submission to validation, cent-based logic, and storage.
- [ ] Render expense history list with clear empty state.
- [ ] Implement expense deletion with immediate recalculation and persistence.
- [ ] Show inline validation/error messages for invalid input.
- [ ] Ensure keyboard usability and basic accessibility (labels, focus, semantic markup).
- [ ] Manually verify add/delete flows in browser (served via local HTTP server).

## Issue 5 — Settlement summary, reset, polish, CI, and release prep
- [ ] Render net balances per person.
- [ ] Render simplified settlement summary ("who owes whom") with concrete amounts.
- [ ] Add confirmed "Clear all data" reset button (confirmation required before clearing).
- [ ] Polish responsive/mobile layout and minimalist styling.
- [ ] Add/verify empty states and user-friendly messaging for no data/corrupt-reset cases.
- [ ] Add GitHub Actions workflow (`.github/workflows/test.yml`) to run `node --test` on push and pull request.
- [ ] Update `README.md` with manual QA checklist, local HTTP server instructions, and CI/test notes.
- [ ] Run `node --test` and confirm all tests pass.
- [ ] Perform manual smoke test (add, delete, reset-confirm, refresh persistence, mobile/desktop layout).
- [ ] Mark v0.1.0 as ready/released in docs once acceptance criteria are met.

## Cross-cutting checks (every issue/PR)
- [ ] Keep solution vanilla (HTML/CSS/JS only), static, and GitHub Pages compatible.
- [ ] Keep money calculations in integer cents.
- [ ] No external dependencies added.
- [ ] No secrets or credentials committed.
- [ ] Explain commands before executing them.
- [ ] Update `PROGRESS.md` when tasks are completed.
