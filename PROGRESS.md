# PROGRESS.md — RoomSplit

Tracks completed work for the RoomSplit v0.1.0 project.

## Status legend
- `[ ]` Not started
- `[~]` In progress
- `[x]` Done

## Current milestone
**v0.1.0** — Smallest useful single-page RoomSplit app (equal split, localStorage, static hosting)

## Planning / docs
- [x] Read `PROMPT.md` and proposed project plan.
- [x] Accepted the 8 proposed defaults with clarifications.
- [x] Wrote `SPEC.md` (includes original scope sentence at top).
- [x] Wrote `AGENTS.md` (includes constraints and workflow safety rules).
- [x] Wrote `TASKS.md` (ordered implementation checklist).
- [x] Wrote `PROGRESS.md` (this tracker).

## Issue 1 — Project scaffold and planning docs
- [ ] Update `README.md` for local HTTP server setup, tests, and v0.1.0 note.
- [ ] Create base static files (`index.html`, `styles.css`, `js/app.js`).
- [ ] Add minimal app shell sections.
- [ ] Verify local HTTP server load (no console errors).

## Issue 2 — Money/split calculation logic with tests
- [ ] Implement `js/logic.js` pure calculation/validation functions.
- [ ] Implement deterministic equal-split remainder rule.
- [ ] Implement net balance and simplified settlement calculations.
- [ ] Add and pass `node --test` logic tests.

## Issue 3 — LocalStorage persistence layer
- [ ] Implement `js/storage.js` (versioned key, safe load/save/clear).
- [ ] Handle corrupt/missing stored data safely.
- [ ] Add and pass storage normalization tests.

## Issue 4 — Expense entry, roommate management, and history UI
- [ ] Implement roommate list management UI.
- [ ] Implement add-expense form and validation.
- [ ] Render expense history.
- [ ] Implement expense deletion.
- [ ] Manual browser verification (add/delete).

## Issue 5 — Settlement summary, reset, polish, CI, and release prep
- [ ] Render net balances and simplified "who owes whom" summary.
- [ ] Implement confirmed "Clear all data" reset button.
- [ ] Responsive/minimalist UI polish and empty states.
- [ ] Add GitHub Actions workflow for `node --test`.
- [ ] Pass automated tests and manual smoke test.
- [ ] Mark v0.1.0 ready/released.

## Notes / decisions log
- 2026-12-09: Accepted defaults: roommate list UI, deterministic remainder allocation (sorted names), simplified net settlement, integer cents, `$0.00` formatting, timestamp for ordering, no external deps.
- 2026-12-09: Clarifications accepted: include expense deletion + confirmed reset button; use local HTTP server (not `file://`); add GitHub Actions in Issue 5; initial release `v0.1.0`; never commit secrets/credentials; explain commands before executing them.
- 2026-12-09: Implementation not started (planning/docs only, per instruction).

## Next action
Start **Issue 1** implementation after planning review: update `README.md` and create the base static app shell files.