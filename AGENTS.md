# AGENTS.md — RoomSplit development rules

## Project goal

Build the smallest useful RoomSplit web dashboard (v0.1.0): a static, multi-page app (Dashboard, Expenses, Roommates, Payments) that records shared expenses and calculates who owes whom.

## Hard constraints (must follow)

- Use **vanilla HTML, CSS, and JavaScript only**.
- **No backend**, no authentication/accounts, no external APIs, no LLM features.
- **No external dependencies** (no npm packages, no CDN libraries, no frameworks).
- Keep the app compatible with **GitHub Pages** (static files only) and use relative paths between pages.
- Use **localStorage** for persistence, with one shared data source across pages.
- Support **equal, custom-amount, and percentage expense splitting** in v0.1.0.
- Store and calculate money as **integer cents** to avoid rounding errors.
- Keep the UI **responsive and minimalist**.
- Use the **built-in Node.js test runner** (`node --test`) for automated tests.
- **Never commit secrets or credentials** (API keys, tokens, passwords, private keys, or secret env files).

## Accepted product defaults

- Maintain a simple **roommate list** in the UI; expenses select payer/participants from that list.
- Use **deterministic remainder allocation** for uneven splits: sort participants by name and give the first `remainder` participants +1 cent.
- Use **simplified net settlement** across overall balances (not payer-only direct debts).
- Include **expense deletion** and a **confirmed "Clear all data" reset button**.
- Display money as a single currency format: **`$` with `0.00`** (no locale/currency switching).
- Store an auto-added **timestamp** for expense ordering (no complex date-editing feature).
- Initial release version is **v0.1.0**.

## Implementation guidelines

- Prefer small, readable modules/files over abstractions.
- Keep calculation logic pure and testable (separate from DOM code).
- Do not introduce build steps or package installs.
- Use browser-safe JavaScript that works on GitHub Pages; keep Node tests compatible with Node's built-in runner.
- Handle invalid input and corrupt localStorage data with clear, user-friendly behavior (no crashes).
- Preserve existing user data format when possible; if changing storage shape, add safe migration/fallback.
- Use a **local HTTP server** for development/manual testing (do not rely on opening `index.html` via `file://`).

## Workflow and safety rules

- **Explain commands before executing them.**
- Do not commit secrets, credentials, or personal/local-only files.
- Keep changes small and scoped to the current issue/PR.
- Do not bundle unrelated refactors.
- Update docs (`SPEC.md`, `README.md`, `TASKS.md`, `PROGRESS.md`) when behavior or setup changes.

## Testing expectations

- Add/update `node --test` tests for any calculation or data-normalization logic changes.
- Run `node --test` before finishing a PR.
- Add/maintain GitHub Actions automation for `node --test` (Issue 5).
- Manually verify the main UI flow in a browser served over HTTP:
  - add roommate/expense
  - view balances/settlement
  - delete expense
  - reset data with confirmation
  - refresh persistence
  - mobile layout

## Code style

- Clear names, small functions, minimal comments (only where needed).
- No dead code or unused files.
- Keep accessibility basics in mind (labels, focus states, readable contrast, semantic HTML).

## PR / issue scope

- Each issue/PR should be small and focused.
- Suggested order: scaffold/docs -> logic/tests -> storage -> UI -> settlement/polish/CI.
- Include expense deletion and confirmed reset in the UI work (Issues 4/5 as planned).

## Definition of done (for a task)

- Meets the issue acceptance criteria.
- Respects all hard constraints above.
- Tests pass (`node --test`) when applicable.
- No external dependencies added.
- No secrets or credentials committed.
- UI remains responsive and usable.
