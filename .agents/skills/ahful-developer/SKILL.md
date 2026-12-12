---
name: ahful-developer
description: >-
  AHFULOpenSource developer handbook and workflow guide. Use when planning,
  implementing, debugging, or verifying Frontend (React/Vite/Redux/Firebase)
  or Backend (Python/Flask/PyMongo/Swagger) changes, or when referencing
  feature-folder structure, Backend 3-layer conventions, Swagger updates,
  verification gates, and human-reviewer handoff procedures.
---

# AHFUL Developer Skill

Comprehensive engineering workflow for `AHFULOpenSource`. Always obey the root [AGENTS.md](../../../AGENTS.md) guardrails alongside these procedures.

## Quick References
- **Repo architecture, file maps, CSS layers, and known tech debt**: [Architecture Reference](./references/Architecture.md)
- **Commands, verification gates, linting status, and git handoff**: [Verification & Workflow Reference](./references/VerificationAndWorkflow.md)
- **Human developer docs**: [README-Developers.md](../../../README/Developer/README-Developers.md), [CodingStyle.md](../../../README/Developer/CodingStyle.md), and [FirebaseHostingAndDeploy.md](../../../README/Developer/Frontend/FirebaseHostingAndDeploy.md)

---

## Workflow 1: Frontend Changes (`Frontend/`)

1. **Locate or create the feature folder** under `Frontend/src/<Feature>/` (e.g., `WorkoutLogger/`, `Food/`, `Auth/`):
   - Place page/feature components (`*.jsx`), API fetch helpers (`QueryFunctions-<Feature>.js`), Redux slice (`*Slice.js` / `*Slice.jsx`), and feature stylesheet (`*.css`) together inside the feature folder.
   - Register new Redux slices in `Frontend/src/store.jsx`.
   - Register new page routes in `Frontend/src/AHFULApp.jsx` and sidebar links in `Frontend/src/navbar.jsx`.
   - Import `API_BASE_URL` from `Frontend/src/ApiConfig.js` for all Backend `fetch()` calls (never hardcode `http://localhost:5000` or `https://api.ahful.app`).
2. **Follow styling conventions (4-Layer Mobile-First CSS Standard)**:
   - Use theme tokens (`var(--...)`) from `Frontend/src/Stylesheets/Themes/Lightmode.css` (`:root`) and `Darkmode.css` (`.dark`) — zero hardcoded hex/`rgb()`/`rgba()`/named colors outside `Themes/`.
   - Reuse Layer 2–3 global primitives from `Frontend/src/Stylesheets/` (`Layout.css`, `Components.css`: `.ahful-card*`, `.ahful-grid*`, `.ahful-btn*`, `.ahful-form*`, `.ahful-modal-*`, `.ahful-fab`/`ahful-fab-left`/`ahful-fab-right`, `.solo-page-container`, `.dual-page-*`; imported once in `Frontend/src/Main.jsx`).
   - Scope every selector inside feature `PascalCase` CSS files using that folder's 3–6 letter prefix (`CodingStyle.md` / `Frontend/test/CssStandard.test.js`), write mobile-first base styles with `@media (min-width: 768px)` and `@media (min-width: 1200px)` only, and never use inline `style={{...}}`, `!important`, or CSS ID selectors (including class-based `useTutorial.js` selectors).
3. **Add/update tests** under `Frontend/test/` (`node --test`).
4. **Verify**:
   - Run `npm --prefix Frontend test` (includes `CssStandard.test.js`) and `npm --prefix Frontend run build`.
   - Confirm zero compile/bundling/standard-gate errors before handing off.

---

## Workflow 2: Backend Changes (`Backend/`)

1. **Follow the 3-layer pattern**:
   - **Route (`Backend/APIRoutes/<Domain>Routes.py`)**: Define Flask Blueprint routes registered under `/api` in `Backend/AHFULbackend.py`; apply auth decorators from `Backend/Auth/verification.py` where protected.
   - **Service (`Backend/Services/<Domain>Driver.py`)**: Implement business logic and validation, returning `(result, err)` tuples.
   - **DataModel (`Backend/DataModels/<Domain>Object.py`)**: Encapsulate PyMongo collection queries via `current_app.MongoDBConn`.
2. **Keep Swagger in sync**:
   - Update `swaggerConfig` in `Backend/APIRoutes/SwaggerRoutes.py` whenever routes, parameters, or response shapes change.
3. **Respect Python naming & comment rules** (`Backend/LintingScripts/.pylintrc`):
   - `PascalCase` files/folders/classes, `snake_case` functions/methods, `camelCase` variables/arguments, `UPPER_CASE` constants, max 100 chars/line, and `#` comments instead of `"""` docstrings.
4. **Verify**:
   - Run `python3 Backend/LintingScripts/CheckPascalCase.py Backend/` and `python3 -m compileall -q Backend/APIRoutes Backend/Services Backend/DataModels Backend/Auth Backend/AHFULbackend.py` (or `.venv/bin/pylint` if installed).
   - Do **not** assume `pytest` can connect to MongoDB in your environment—delegate live route/DB integration testing to the human reviewer.

---

## Workflow 3: Definition of Done & Human Handoff

Before concluding any implementation task:
1. Run all applicable compile, build, naming, and offline unit tests (see [Verification & Workflow Reference](./references/VerificationAndWorkflow.md)).
2. If tests fail because of missing local DB setup or gaps in the existing test suite, ensure **code compilation / `vite build` passes**, clearly call out what passed vs. what needs real-world testing, and ask the human reviewer to verify.
3. Stay on the current branch without committing; end with a **suggested commit message** summarizing the changes.
