# RoomSplit

RoomSplit is a small, private, static dashboard for roommates to record shared household expenses and see who owes whom. It has four connected pages — Dashboard, Expenses, Roommates, and Payments — and runs entirely in the browser. Data is stored on the device with `localStorage`: no accounts, backend, external APIs, or external dependencies.

Current release: **v0.1.0** (multi-page redesign implemented; final verification pending).

## Features

- Shared desktop sidebar and mobile bottom navigation with an active-page indicator.
- Dashboard with household totals, outstanding balances, and recent transactions.
- Maintain a roommate list used by the expense form, with individual balances and open obligations.
- Add shared expenses with a description, total, payer, and participants.
- Split expenses equally, by exact custom amounts, or by percentages using integer cents and deterministic remainder handling.
- Edit an expense's split while keeping its description, total, payer, and participants locked.
- View expense history, net balances, direct expense debts, and a simplified "who owes whom" settlement.
- Record full or partial repayments against individual expense debts, with payment history and reversal.
- Prevent payment overages, accidental duplicate payments, and edits/deletions that would invalidate recorded payments.
- Delete individual expenses and clear all local data after confirmation.
- Responsive, minimalist editorial interface with native dialogs, deliberate empty states, and accessible inline SVG icons.
- All pages read and write the same versioned localStorage record, so navigating does not lose data.

## Run locally

No install step is required because the app has no external dependencies. Serve the project root over HTTP rather than opening a page directly via `file://`.

Example using Python:

```sh
python -m http.server 8000
```

Then visit `http://localhost:8000` in a browser. The dashboard is `index.html`; the other pages are `expenses.html`, `roommates.html`, and `payments.html`. Navigation between pages uses relative paths.

For GitHub Pages, publish the repository root containing `index.html`; no build step is needed.

## Tests

Automated tests use the Node.js built-in test runner:

```sh
node --test
```

The test suite has no external test libraries. The `package.json` file only enables ES modules for Node's test runner and declares no dependencies. Tests cover the shared four-page shell, navigation model and active-page rendering, local-only asset references, accessible dialog/form markup, unique IDs and controller-to-page DOM wiring, version rendering, the GitHub Actions test workflow, money parsing/formatting, deterministic equal/custom/percentage splits, percentage rounding, net balances, simplified settlement, expense repayment validation (partial, full, overpayment, duplicate, reversal), payment-aware balances, storage normalization/migration, safe load/save/clear behavior (including corrupt-data fallback), and pure UI state operations (validation, normalization, ordering, deletion, split editing, and calculation integration).

GitHub Actions runs the same command on pushes and pull requests via `.github/workflows/test.yml`.

## Manual QA checklist

Run the app over HTTP (`python -m http.server 8000`) and verify:

- Navigate between all four pages using the desktop sidebar and the mobile bottom navigation; confirm the active page is highlighted and every link works.
- Confirm data persists across navigation: add roommates on Roommates, add an expense on Expenses, then review it on Dashboard and Payments.
- Add roommates; blank and case-insensitive duplicate names show inline errors.
- Add a valid expense and confirm history shows newest first with per-person split amounts.
- Add a $4,440 rent expense with custom amounts $1,600, $1,500, and $1,340; confirm the allocations and $0.00 remaining.
- Add a percentage split; confirm invalid totals are blocked and leftover cents are allocated without losing money.
- Edit an expense split; confirm amount and participants stay locked and validation applies.
- Record a partial repayment, then the remaining amount; confirm unrelated debts stay unchanged.
- Submit the same payment twice in quick succession; confirm the duplicate is rejected.
- Delete a payment and confirm the outstanding debt returns.
- Confirm an expense with payments cannot be deleted or split-edited.
- Confirm net balances and the "Who owes whom" settlement update after expenses and payments.
- Delete an expense and confirm balances/settlement update immediately.
- Open and close the expense and payment dialogs with their close, cancel, and backdrop controls.
- Click "Clear all data", cancel once, then confirm; the app should reset and localStorage should be empty.
- Refresh each page and confirm remaining data persists, including payment history.
- Check the layout at narrow and wide viewport widths; confirm the sidebar becomes a bottom navigation bar and controls remain usable.

## Project docs

- `SPEC.md` — scope, features, exclusions, and acceptance criteria
- `AGENTS.md` — development constraints and workflow rules
- `TASKS.md` — ordered implementation checklist
- `PROGRESS.md` — current status and decisions

## Status

RoomSplit v0.1.0 now uses a four-page editorial dashboard shell with shared navigation and page controllers, while retaining roommate management, expense entry with equal/custom/percentage splits, split editing, newest-first history, deletion, localStorage persistence with backward-compatible migration, net balances, direct expense debts, full/partial repayments with history and reversal, simplified settlement, confirmed reset, and CI workflow configuration. The calculation and storage modules remain shared and unchanged in behavior across pages. Automated/manual verification still requires human execution in this environment (shell access is restricted). See `PROGRESS.md` for completed work and remaining verification.

## Screenshot

![RoomSplit dashboard](docs/dashboard.png)

## Demo

![RoomSplit demonstration](docs/demo.gif)
