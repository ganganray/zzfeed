# Repository Guidelines for Collaborating AI Agents

These rules apply to **every** AI coding agent working in `zzfeed`, across both the private household branch (`family`) and the public open-source branch (`main` / `github-main`). Read and follow them before proposing or making any change.

## 1. Product Scope & Safety

- **Audience & Language**: This app supports family complementary feeding (solid food) planning and feeding logs. Default UI copy must remain in **Simplified Chinese (`zh-CN`)**.
- **Three-Layer Data Model (Critical)**: Always preserve the clear separation between:
  1. **System Suggestions** (built-in templates & food library)
  2. **Parent Plans** (manual schedule overrides)
  3. **Actual Records** (what the baby actually ate, reactions, milk/breastfeeds, daily notes)
  Modifying templates or plans must **never** overwrite, prune, or delete saved actual records.
- **Evidence-Based Guidance Only**: Any feeding, allergen, preparation, storage, or safety suggestion must cite authoritative public guidelines (AAP, CDC, NIAID, FDA, EFSA, NHS, USDA) and note applicability conditions. **Never** generate individualized medical diagnoses or treatment advice.

## 2. Data & Privacy (Hard Rules)

- **Fictional Data Only**: Code, automated tests, demos, screenshots, and commit messages must use strictly fictional baby profiles and feeding records.
- **Never Commit Secrets or Personal Data**: Keep `.env`, `.env.*` (except `.env.example`), access passwords/tokens, `data/`, backups/exports, real baby names/birthdates/photos/health notes, personal email addresses, and private server hostnames or domains outside Git tracking.
- Document new environment variables exclusively with placeholder values in `.env.example`.
- Before finishing any task, verify `git status` and staged diffs do not contain `.env`, `data/`, or real personal data.

## 3. Architecture & Engineering Guardrails

- **Zero Third-Party Dependencies**:
  - Backend (`server.py`): Python 3.9+ standard library only.
  - Frontend (`static/`): Native HTML, CSS, and ES Modules only.
  - Tests (`tests/`): Python `unittest` and Node built-in `node:test`.
  - Do **not** add `pip` or `npm` dependencies without explicit user approval and justification.
- **Frontend Security (Mandatory)**:
  - **Forbidden APIs**: Never use `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `eval`, or native dialogs (`alert()`, `confirm()`, `prompt()`).
  - Build DOM safely using the existing `el()` helper, `textContent`, `setAttribute()`, `replaceChildren()`, and `document.createElementNS()` (for SVG).
  - Never store passwords, session IDs, or CSRF tokens in `localStorage` or `sessionStorage`.
  - Keep CSP strict (no `unsafe-inline`, no `unsafe-eval`).
- **Backend Security (Mandatory)**:
  - Validate every incoming API/import/external-plan payload against strict allow-lists and fail closed on invalid input.
  - Preserve atomic writes (`tempfile` + `os.fsync` + `os.replace`), same-origin + `X-Requested-With` + CSRF checks, and per-IP rate limiting.
  - Never log passwords, cookies, session IDs, or CSRF tokens.
- **Relative Paths for Dual-Mode Hosting**:
  - All asset and API URLs in `static/` must stay **relative** (`./styles.css`, `./app.js`, `./api/...`, `./manifest.webmanifest`, `./icon.svg`) so the static GitHub Pages Demo subpath (`/zzfeed/`) works identically to self-hosted deployments.
- **Backward Compatibility**:
  - Keep `ZZFEED_*` env vars preferred with fallback to legacy `ZAIZAI_*`.
  - Keep existing `data/feeding.json` schemas readable without destructive migration (legacy files lacking `planTemplate` / `toleratedFoods` continue defaulting cleanly).
  - Accept both `X-Requested-With: zzfeed` and legacy `ZaizaiFeed`.
- **Household Customization vs. Core Code**:
  - Put family-specific menus, new age-stage templates, or extra foods in an external JSON file mounted via `ZZFEED_PLAN_FILE` (e.g., `data/custom-plan.json`) instead of hardcoding personal assumptions inside `static/plan.js`.

## 4. Dual-Track Branch & Collaboration Rules

This project intentionally separates private household iteration from public open-source releases:

- **`family` branch (Private Forgejo `origin` ONLY)**:
  - Used for rapid, household-specific experimentation and daily home use.
  - Agents working on `family` may implement features tailored to the household without premature generalization, **but must still obey Sections 1–3** (zero dependencies, safe DOM, three-layer data separation, relative paths, no real personal data committed).
  - **NEVER** push `family`, `archive/*`, or any private branch to the public `github` remote.
- **Public `main` / `github-main` branch (GitHub `github` remote)**:
  - Strictly generic, privacy-scrubbed, tested, and documented for the public.
  - Never run a raw `git merge family` into `github-main`/`main`, as that risks leaking private branch history or household-specific assumptions. Instead, curate and generalize desired features into clean, focused commits.
  - When syncing public improvements back to the household, merge `github/main` (or updated `origin/main`) into `origin/family`.
- **Git Identity**:
  - Commits destined for GitHub must use a GitHub noreply email (`@users.noreply.github.com`), never a private email address.

## 5. Verification & Documentation

Before committing code changes, run all applicable checks and confirm they pass:

```bash
# Backend unit tests (must bind strictly to 127.0.0.1)
python3 -m unittest discover -s tests -v

# Frontend plan engine & storage validation tests
node --test tests/test_plan.mjs

# JS syntax checks
node --check static/app.js && node --check static/plan.js && node --check static/storage.js

# Static DOM & dialog safety check
grep -rnE 'innerHTML|outerHTML|insertAdjacentHTML|document\.write|\balert\(|\bconfirm\(|\bprompt\(' static/
```

- Always update `README.md` (and `CHANGELOG.md` for notable releases) when features, configuration keys, or deployment steps change.
