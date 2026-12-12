# AHFULOpenSource Architecture Reference

Verified codebase structure and conventions for Frontend and Backend development.

---

## 1. Frontend Architecture (`Frontend/`)

- **Stack**: React 19, Vite 8 (`port 5173`), Redux Toolkit + `redux-persist` (`localStorage`), React Router 7, Firebase 12 (`firebase/auth`, `firebase/messaging`), Leaflet / `react-leaflet`, Recharts, `react-muscle-highlighter`.
- **Entry & Shell (`Frontend/src/`)**:
  - `Main.jsx` — Mounts React root with `StoreProvider`, `PersistGate`, and `BrowserRouter`.
  - `AHFULApp.jsx` — Defines `<Routes>`, syncs `.dark` class on `document.body` from Redux `setting.theme`, waits for `GetFirebaseUser()`, and triggers `WhoAmI(dispatch, navigate)`.
  - `Layout.jsx` — Authenticated shell rendering `Header`, `Navbar`, `CalendarButton`, `TutorialOverlay`, `<Outlet />`, and `Footer`.
  - `store.jsx` — Persists 7 slices (`calendar`, `setting`, `pullExercise`, `pullTemplate`, `pullWorkout`, `pullPersonalExercise`, `pullUserFood`).
  - `ApiConfig.js` — Exports normalized `API_BASE_URL` (`import.meta.env?.VITE_API_BASE_URL || "http://localhost:5000/api"`), re-exported by `Auth/SessionManager.js`.
  - `firebase.js` & `public/firebase-messaging-sw.js` — Initialize Firebase with the public Web App config (`authDomain: "www.ahful.app"`, `projectId: "hello-world-311604"`, no Storage/Firestore, commented `TODO(analytics)` placeholder) and export `auth`, `firebaseAHFULgoogleProvider`, and `messaging`.
  - `Frontend/firebase.json` — Firebase Hosting SPA rewrite (`**` → `/index.html`) and edge security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy: same-origin-allow-popups` for Google Sign-In popups, and `Content-Security-Policy-Report-Only`).
  - `QueryFunctions.js` — Shared `formatTime` helper plus shared workout and personal-exercise fetches.

### Feature Folders (`Frontend/src/<Feature>/`)

Each feature folder groups React components (`.jsx`), feature API fetch helpers (`QueryFunctions-<Feature>.js`), Redux slices (`*Slice.js`/`*Slice.jsx`/`*Slicer.jsx`), and feature `.css` files:

| Feature Folder | Domain | Query / Logic File(s) | Redux Slice | Stylesheet(s) |
|----------------|--------|-----------------------|-------------|---------------|
| `AIChat/` | AI companion chat (`aicha-`) | `CompanionAI.js` | — | `AIChat.css`, `CompanionAI.css` |
| `Auth/` | Firebase login/signup, profile, settings, verification, tutorial (`auth-`) | `QueryFunctions-Auth.js`, `HandleAHFUL*.js`, `FetchUserSettings.js`, `GetFirebaseUser.js`, `WhoAmI.js`, `SettingsHook.jsx`, `ValidateAHFULPasswordPolicy.js`, `useTutorial.js` | `SettingsSlice.jsx` | `Auth.css`, `Profile.css`, `TutorialOverlay.css` |
| `Calendar/` | Date picker & navigation (`cal-`) | `UseCalendar.js` | `CalendarSlicer.jsx` | `Calendar.css`, `CalendarButton.css`, `DateNavigation.css` |
| `Dashboard/` | Home dashboard & streaks (`dash-`) | — | — | `Dashboard.css`, `StreakCounter.css` |
| `ExercisesCard/` | Exercise picker & catalog (`execar-`) | `QueryFunctions-Exercises.js` | `PullExerciseSlice.jsx` | `ExercisesCard.css` |
| `Favorites/` | Favorites hub (`fav-`) | `QueryFunctions-Favorties.js` *(sic)* | — | `FavoritesHub.css` |
| `Food/` | Food log & nutrition chart (`food-`) | `QueryFunctions-Food.js` | `PullUserFoodSlice.js` | `FoodLog.css`, `TodayFoodChart.css` |
| `Gyms/` | Leaflet map & OSM Nominatim geocoding (`gym-`) | `QueryFunctions-Gym.js` | — | `Map.css` |
| `HistoryPRs/` | Workout history & PR charts (`hisprs-`) | — | `PullPersonalExerciseSlice.js` | `ExploreWorkouts.css` |
| `MeasurementLogger/` | Body measurements (`mealog-`) | — | — | `MeasurementLogger.css` |
| `SocialWall/` | Friends & shared workouts (`socwal-`, `PublicWallTab.jsx`, `PrivateMessagesTab.jsx`) | `socialApi.js` | `SocialWallSlice.js` | `SocialWall.css` |
| `Tasks/` | Tasks & dashboard task list (`tasks-`) | `QueryFunctions-Tasks.js` | — | `ExploreTasks.css` |
| `Templates/` | Workout templates (`templ-`) | `QueryFunctions-Templates.js` | `PullTemplateSlice.js` | `Templates.css` |
| `WorkoutLogger/` | Two-screen workout logger, exercise drawer, set table, muscle heatmap, sharing, autosave (`worlog-`) | `QueryFunctions-WorkoutLogger.js`, `useAutosave.js` | `PullWorkoutSlice.js` | `WorkoutLogger.css`, `HeatMap.css` |

### 4-Layer Mobile-First CSS Architecture
Global Layers 1–3 are imported once in strict cascade order in `Frontend/src/Main.jsx`:
1. **Layer 1 — Theme Tokens (`Frontend/src/Stylesheets/Themes/`)**: `Lightmode.css` (`:root`) and `Darkmode.css` (`.dark`) define design tokens with strict 1:1 parity (`--color-*`, `--gradient-*`, `--text-*`, `--border-*`, `--radius-*`, `--shadow-*`, `--accent-*`, `--space-*`, `--z-*`, `--header-height`, `--sidebar-width-*`, `--fab-*`, overlays, tints, focus rings).
2. **Layer 2 — Base & Shell (`Frontend/src/Stylesheets/Base.css`, `Layout.css`)**: Zero-specificity `:where(...)` element resets and `.ahful-*` app shell (header, centered `40×40px` hamburger `X`, opaque full-screen mobile drawer, `200px` tablet / `240px` desktop sidebar, footer, loading, TOS, `.solo-page-container`, `.dual-page-*`).
3. **Layer 3 — Shared Components (`Frontend/src/Stylesheets/Components.css`)**: Reusable `.ahful-card*`, `.ahful-grid*`, `.ahful-btn*`, `.ahful-form*`, `.ahful-input`/`.ahful-select`/`.ahful-textarea`, `.ahful-modal-*`, `.ahful-alert-*`, `.ahful-badge`, `.ahful-todo-*`, and left/right floating action buttons (`.ahful-fab`, `.ahful-fab-left`, `.ahful-fab-right`).
4. **Layer 4 — Feature CSS (`Frontend/src/<Feature>/*.css`)**: Co-located `PascalCase` stylesheets strictly scoped with each feature's canonical 3–6 letter prefix, expanding mobile-first only via `@media (min-width: 768px)` and `@media (min-width: 1200px)` (enforced by `Frontend/test/CssStandard.test.js`).

---

## 2. Backend Architecture (`Backend/`)

- **Stack**: Python 3.13+, Flask 3.1, PyMongo 4.16, `firebase-admin` 7.3, `flask-cors`, `flask-swagger-ui`, `google-adk` 1.28.1.
- **Entry Point (`Backend/AHFULbackend.py`)**:
  - `create_app()` loads `.env`, connects MongoDB (`Services.MongoDriver.connect_mongo`), initializes Firebase Admin (`./firebaseSecret.json`), registers 16 route blueprints under `AHFULAPI` (`url_prefix='/api'`) plus `swaggerUIBlueprint`, enables CORS from `CORS_ORIGINS` env (defaulting to `http://localhost:5173,http://localhost:5000`), and starts `NotificationScheduler` (300s interval).
  - Exposes module-level `app = create_app()` for WSGI servers.
- **Directory Layout**:
  - `Backend/APIRoutes/` (17 files): `ChatRoutes.py`, `ExerciseRoutes.py`, `FoodRoutes.py`, `GymRoutes.py`, `MeasurementRoutes.py`, `PersonalExRoutes.py`, `PromoRoutes.py`, `SignInRoutes.py`, `SocialRoutes.py`, `SwaggerRoutes.py`, `TaskRoutes.py`, `TemplateRoutes.py`, `TokenRoutes.py`, `UserRoutes.py`, `UserSettingsRoutes.py`, `VerificationRoutes.py`, `WorkoutRoutes.py`.
  - `Backend/Services/` (17 drivers/services + `__init__.py`): `*Driver.py` modules plus `MongoDriver.py`, `NotificationScheduler.py`.
  - `Backend/DataModels/` (16 files): `*Object.py` wrappers around MongoDB collections (`SocialObject.py`, `SocialPostsObject.py`, `SocialSharedWorkoutsObject.py`, `WorkoutObject.py`, etc.).
  - `Backend/Auth/verification.py`: Role and session cookie decorators (`login_required_unverified`, `login_required_user`, `login_required_dev`, `login_required_admin`, `login_required_gym_owner`).
  - `Backend/character.py`: `google-adk` `LlmAgent` definition for AI Chat.
  - `Backend/LintingScripts/`: `CheckPascalCase.py` and `.pylintrc`.

---

## 3. Authentication & Email Verification Flow

- **Provider**: Firebase Authentication handles Email/Password sign-up/login, Google popup sign-in, password reset, and **email verification emails** (`HandleAHFULEmailSignUp.js` sends the initial email on signup; `NotVerified.jsx` provides Continue, 60s-cooldown Resend, Sign-out, and focus/visibility/5s auto-sync via `CompleteBackendLogin.js` `refreshAndCompleteVerification()`; `VerifyEmail.jsx` handles both `?mode=verifyEmail&oobCode=` via `applyActionCode` and `?status=success`, forwarding non-verification actions to `/__/auth/action`).
- **Session Exchange**: Frontend obtains a fresh Firebase ID token (`user.getIdToken(true)`) and posts it to `POST /api/AHFULauth/firebase-login`; `SignInDriver.ahful_backend_firebase_login()` verifies it via `firebase_admin.auth.verify_id_token()`, syncs `email_verified` in MongoDB, and sets `session_id`, `magic_bits`, and `user_settings` cookies.
- **Guards & Admin Deverification**: `Backend/Auth/verification.py` uses `VerificationDriver.py` (`confirm_user_*`) to validate cookies/roles. `VerificationRoutes.py` exposes admin-only `POST /api/AHFULverify/deverify/user_id/` (syncing `email_verified=False` in both MongoDB and Firebase Auth via `firebase_admin.auth.update_user`) and `501` TODO stubs on `/verify/phone/*` for future Firebase Phone Auth. Legacy `Flask-Mail`, `EmailDriver.py`, and email-token verification endpoints have been removed.

---

## 4. CI/CD, Hosting & Known Tech Debt

- **Local-first DX & `main` → `Production` CI/CD**: Development runs 100% locally (`localhost:5173` ↔ `localhost:5000`); `deploy-staging.yml` is retired. PRs to `main` and `Production` run `.github/workflows/ci-checks.yml` (Frontend test/build/`npm audit`, Backend `compileall`/`pip-audit`). Merging `main` → `Production` runs path-filtered `.github/workflows/deploy-production.yml` (`Frontend/**` → Firebase Hosting `live` via keyless Workload Identity Federation `roles/firebasehosting.admin`; `Backend/**` → GCP VM SSH + `requirements.txt` install + systemd restart). Never install the full-access Firebase GitHub integration; maintainers may deploy ad-hoc UI previews locally via `(cd Frontend && firebase hosting:channel:deploy preview --expires 7d)`. See `README/Developer/Frontend/FirebaseHostingAndDeploy.md`.
- **No active/dormant route inventory yet**: All routes under `Backend/APIRoutes/` should be treated carefully; don't delete routes or drivers unless requested.
- **Linting setup**: `eslint` packages are not installed in `Frontend/package.json` or CI (`eslint.config.cjs` serves as a naming/import rule reference). CSS rules, `PascalCase` `.css` filenames, theme token parity, inline-style prohibition, and case-sensitive relative JS/JSX imports are enforced natively by `Frontend/test/CssStandard.test.js` under `npm --prefix Frontend test` (`biome.json` and `siteStyles.css` have been removed).
- **Legacy filenames**: `navbar.jsx`, `store.jsx`, `firebase.js`, `socialApi.js`, and `Favorites/QueryFunctions-Favorties.js` remain as-is until a dedicated cleanup.
- **Backend doc lag**: `README/Developer/Backend/FileStructure.md` and `README/Developer/Backend/API.md` route table still list only an older subset of backend files.
