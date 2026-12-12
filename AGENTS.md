# AHFULOpenSource Agent Guidelines

Always-on rules for agents working in this repository. For detailed architecture maps, commands, and workflows, activate the `ahful-developer` skill (`.agents/skills/ahful-developer/SKILL.md`).

## 1. Secrets & Sensitive Files (Never Read or Expose)
- **Never** read, print, log, or commit `.env` files (`Frontend/.env`, `Backend/.env`) or credential/auth files (`Backend/firebaseSecret.json`, `Backend/VertexAISecret.json`, `Backend/AHFULGmailCreds.json`, `Backend/runGmailAuth.py`, `Backend/token.json`).
- In documentation or code comments, reference only environment variable **names** (never values).

## 2. Naming & Style Conventions (New Code & Files)
Follow `README/Developer/CodingStyle.md` for all newly created code and files:
- **Folders & files**: `PascalCase` (e.g., `WorkoutLogger/`, `UserProfile.jsx`, `UserDriver.py`). Leave existing legacy lowercase/camelCase filenames (`navbar.jsx`, `store.jsx`, `firebase.js`, `socialApi.js`) unchanged unless explicitly asked to rename them.
- **Variables & attributes (JS & Python)**: `camelCase`
- **Python functions & methods**: `snake_case`
- **Classes & Python modules**: `PascalCase`; **Constants**: `UPPER_CASE`
- **Python comments**: Use `#` comments above modules, classes, and functions instead of `"""` triple-quoted docstrings.
- **Frontend CSS**: Follow the 4-layer mobile-first standard (`Stylesheets/Themes/` tokens, `Stylesheets/Base.css`, `Stylesheets/Layout.css`, `Stylesheets/Components.css` including `.ahful-card`/`.ahful-grid`/`.ahful-fab-*`, imported once in `Frontend/src/Main.jsx`). Keep feature styles in `PascalCase` `.css` files under `Frontend/src/<Feature>/` scoped with that folder's 3–6 letter prefix (`Frontend/test/CssStandard.test.js`), using mobile-first `@media (min-width: 768px)` and `@media (min-width: 1200px)` breakpoints, zero inline `style={{...}}`, zero `!important`, and zero hardcoded colors outside `Themes/`.

## 3. Architecture & Auth Invariants
- **Frontend (`Frontend/src/`)**: Feature-folder organization (`<Feature>/` groups `.jsx` components, `QueryFunctions-<Feature>.js` fetch helpers, Redux slices, and `.css`).
- **Backend (`Backend/`)**: Three-layer flow (`APIRoutes/` → `Services/` → `DataModels/`), with auth decorators in `Backend/Auth/verification.py`. Update `swaggerConfig` in `Backend/APIRoutes/SwaggerRoutes.py` whenever modifying or adding API routes.
- **Authentication & Verification**: User login (Email/Password and Google Sign-In) and email verification emails are handled by **Firebase Authentication** (`firebase/auth` on Frontend, `firebase-admin` on Backend via `POST /api/AHFULauth/firebase-login`). Keep `VerificationDriver.py` session/role guards and admin `deverify_user` Firebase sync intact. Do not reintroduce `@react-oauth/google`, `Flask-Mail`, or custom Gmail verification email flows (`EmailDriver`).
- **Firebase Web Config**: Public Firebase client config lives in `Frontend/src/firebase.js` and `Frontend/public/firebase-messaging-sw.js` (`authDomain: "www.ahful.app"`, `projectId: "hello-world-311604"`, Firestore and Firebase Storage unused/disabled). Do not require `VITE_FIREBASE_*` keys in `Frontend/.env` or re-add `storageBucket` unless tasked; keep `measurementId` / Analytics commented as `TODO(analytics)` until Analytics is implemented.
- **API URLs & Deployment**: Keep local development 100% local (`http://localhost:5173` ↔ `http://localhost:5000`). In Frontend code, always import `API_BASE_URL` from `Frontend/src/ApiConfig.js` (never hardcode `http://localhost:5000` or `https://api.ahful.app`); in Backend code, read `CORS_ORIGINS` from env with `localhost` defaults. Do not modify `.github/workflows/*.yml` or `Frontend/firebase.json` security headers (preserve `Cross-Origin-Opener-Policy: same-origin-allow-popups` for Google Sign-In popups) unless explicitly tasked with CI/CD or hosting changes.

## 4. Verification & Git Handoff
- **Frontend changes**: Run `npm --prefix Frontend test` and `npm --prefix Frontend run build`.
- **Backend changes**: Run `python3 Backend/LintingScripts/CheckPascalCase.py Backend/` and Python compile/syntax checks. **Do not rely on `pytest` locally**—there is currently no local/dev MongoDB environment configured for agents; a human reviewer will run live backend/DB tests.
- **If tests fail or cannot run**: Ensure code compiles/builds cleanly, report exact check results and blockers, and hand off to the human reviewer for final real-world testing.
- **Git workflow**: Stay on the current working branch. Do not switch branches or commit unless explicitly asked; when work is ready for review, provide a suggested commit message for the human reviewer.
