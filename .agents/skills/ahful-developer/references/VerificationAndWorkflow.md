# Verification, Linting & Handoff Reference

## 1. Frontend Verification

Run from repository root (or inside `Frontend/`):

```bash
# Node built-in test runner (test/*.test.js)
npm --prefix Frontend test

# Vite production bundle check (verifies all imports and JSX compilation)
npm --prefix Frontend run build
```

- **Tests (`Frontend/test/`)**: `AuthSession.test.js`, `CssStandard.test.js`, `DashboardChartsCache.test.js`, `SocialWall.test.js`, `WorkoutSearch.test.js`, `WorkoutTimer.test.js`, `WorkoutTitles.test.js`, `unit.test.js`. Includes full CI-parity enforcement of the 4-layer CSS standard, token parity, feature prefixes, inline-style ban, PascalCase CSS filenames, and case-sensitive relative imports via `node --test`.
- **Browser verification**: Spin up `npm --prefix Frontend run dev` (or verify UI in browser) when requested or when visually debugging UI changes.

---

## 2. Backend Verification

Run from repository root:

```bash
# 1. Enforce PascalCase folder/file naming on Backend/
# (Currently reports 6 pre-existing legacy violations: character.py,
# runGmailAuth.py, Auth/verification.py, tests/test_routes.py,
# tests/test_social_wall.py, Services/__init__.py — verify no new violations are introduced)
python3 Backend/LintingScripts/CheckPascalCase.py Backend/

# 2. Syntax & compile check (always works offline without DB)
python3 -m compileall -q Backend/APIRoutes Backend/Services Backend/DataModels Backend/Auth Backend/AHFULbackend.py
```

- **Pylint (when available in `.venv` or PATH)**:
  ```bash
  Backend/.venv/bin/pylint --rcfile=Backend/LintingScripts/.pylintrc Backend/
  ```
  Key rules in `.pylintrc`: `camelCase` variables/args/attrs, `snake_case` functions/methods, `PascalCase` classes/modules, `UPPER_CASE` constants, `max-line-length=100`, plus the repo preference for `#` comments over `"""` docstrings.
- **Workflow / CI parity**: `.github/workflows/ci-checks.yml` runs `npm test`, `npm run build`, `npm audit --audit-level=high`, `compileall`, advisory `CheckPascalCase.py`, and `pip-audit`. If modifying `.github/workflows/*.yml`, validate YAML via `ruby -ryaml -e 'Dir[".github/workflows/*.yml"].each { |f| YAML.load_file(f) }'`.
- **Pytest (`Backend/tests/test_routes.py`)**:
  - **Environment caveat**: There is currently no local/dev MongoDB setup for agents. `Backend/tests/conftest.py` and `test_routes.py` connect to `MONGODB_URI` / `MONGODB_NAME` and assert against seeded `ObjectId`s.
  - **Policy**: Do not treat `pytest` failures (or inability to connect) as a blocker for finishing code changes when no local DB is available. Ensure compile/static checks pass and hand off to the human reviewer for live `pytest` / real-world route testing.

---

## 3. Linting Setup Status

- `LintAll.sh` exists at the repo root (`CheckPascalCase.py` + `pylint` + `npx eslint`).
- Frontend `eslint` dependencies are not installed in `Frontend/package.json` or CI (`Frontend/biome.json` has also been removed). Instead of extra npm dependencies, `Frontend/test/CssStandard.test.js` enforces CSS standards, `PascalCase` `.css` filenames, and case-sensitive relative imports during `npm --prefix Frontend test` (matching `.github/workflows/ci-checks.yml`).
- Follow [CodingStyle.md](../../../../README/Developer/CodingStyle.md) for JS/JSX/Python naming rules, and run `CheckPascalCase.py` for Backend changes.

---

## 4. Swagger Sync Checklist

When adding or editing endpoints in `Backend/APIRoutes/`:
1. Locate the matching path/schema in `swaggerConfig` inside `Backend/APIRoutes/SwaggerRoutes.py`.
2. Update HTTP method, path (relative to `/api` server base), request body/params, and responses.
3. Verify `SwaggerRoutes.py` compiles cleanly (`python3 -m py_compile Backend/APIRoutes/SwaggerRoutes.py`).

---

## 5. Git & Human Code Reviewer Handoff

- **Branch policy**: Work on the active branch alongside the human reviewer; do not switch branches, merge, or run `git commit` unless explicitly instructed.
- **Handoff summary**: At the end of a task, report:
  1. Files created/modified and summary of changes.
  2. Exact verification commands run and their outcomes (noting any skipped DB/integration tests).
  3. Any manual real-world test steps the human should run.
  4. A **suggested commit message** (concise, imperative subject + bulleted body if needed).
