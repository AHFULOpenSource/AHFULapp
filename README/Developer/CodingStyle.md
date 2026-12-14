## Naming Conventions

| Element        | Convention  | Example                        |
|----------------|-------------|--------------------------------|
| Folders/files  | PascalCase  | `UserProfile.jsx`, `DataModels/`  |
| Variables      | camelCase   | `myCoolVariable = "foo"`       |
| Functions      | snake_case  | `def get_user_by_id():`        |
| Classes        | PascalCase  | `class ClassNamesUsePascalCase` |

These conventions are enforced by automated linting tools (see below).

## Linting

The project provides automated linting to enforce code quality and naming standards. You can run all checks at once, or run them individually per area.

### Run All Checks at Once

From the repository root:

```bash
bash LintAll.sh
```

This runs:
1. PascalCase naming check on the Backend
2. pylint on the Backend (using `.pylintrc`)
3. ESLint on the Frontend (using `eslint.config.cjs`)

### Run Backend Checks Separately

**PascalCase check** (files and folders must use PascalCase):

```bash
python3 Backend/LintingScripts/CheckPascalCase.py Backend/
```

**pylint** (code quality and naming enforcement):

```bash
pylint --rcfile=Backend/LintingScripts/.pylintrc Backend/
```

The `.pylintrc` configuration enforces:
- `camelCase` for variable and argument names
- `snake_case` for function and method names
- `PascalCase` for class and module names
- `UPPER_CASE` for constants
- Max 100 characters per line
- Other quality gates (max args, max locals, etc.)

### Run Frontend Checks Separately

**Frontend Tests & CSS Standard Gate** (enforces CSS 4-layer rules, token parity, feature prefixes, inline-style ban, PascalCase CSS filenames, and case-sensitive relative imports with zero extra dependencies):

```bash
npm --prefix Frontend test
```

**ESLint Configuration Note**:
`Frontend/eslint.config.cjs` documents the target JS/JSX ESLint rules (`pascalCase` filenames, `camelCase` variables, case-sensitive imports). ESLint packages are not installed in `Frontend/package.json` or CI, so `Frontend/test/CssStandard.test.js` enforces CSS filenames and case-sensitive relative imports natively under `node --test`.

---

## Frontend CSS Standard

All Frontend styling follows a strict 4-layer mobile-first architecture imported in exact order inside `Frontend/src/Main.jsx`:

1. **Layer 1 — Theme Tokens (`Frontend/src/Stylesheets/Themes/`)**:
   - `Lightmode.css` (`:root`) and `Darkmode.css` (`.dark`) define all colors, gradients, typography, spacing, radii, shadows, overlays, accent tints, z-index layers, and focus rings with strict 1:1 custom property parity.
   - Zero hardcoded hex, `rgb()`, `rgba()`, or named colors are permitted outside `Themes/`.
2. **Layer 2 — Base & Shell (`Frontend/src/Stylesheets/Base.css` & `Layout.css`)**:
   - `Base.css`: Global `box-sizing: border-box` and zero-specificity `:where(...)` element defaults. Never use `* { box-sizing: border-box; }` in feature stylesheets.
   - `Layout.css`: Mobile-first `.ahful-*` app shell (header, centered `40×40px` hamburger `X`, opaque full-viewport mobile drawer, tablet/desktop persistent sidebar, footer, loading, TOS, and `.solo-page-container` / `.dual-page-*` wrappers).
3. **Layer 3 — Shared Components (`Frontend/src/Stylesheets/Components.css`)**:
   - Shared UI primitives: `.ahful-card*`, `.ahful-grid*`, `.ahful-btn*`, `.ahful-form*`, `.ahful-input`, `.ahful-select`, `.ahful-textarea`, `.ahful-modal-*`, `.ahful-alert-*`, `.ahful-badge`, `.ahful-empty-state`, `.ahful-todo-*`.
   - **Standard Floating Action Buttons (FABs)**: Left and right floating controls use `.ahful-fab` + `.ahful-fab-left` or `.ahful-fab-right` (circular `56×56px` surface, rounded `50%`, theme tokens). Every page may use at most one left and one right floating button.
4. **Layer 4 — Feature Styles (`Frontend/src/<Feature>/*.css`)**:
   - Co-located `PascalCase` CSS files inside each feature folder (`Templates.css`, `ExercisesCard.css`, etc.), scoped strictly to that feature's canonical 3–6 letter prefix.

### Breakpoints (Mobile-First Only)

- **Base (`< 768px`)**: Mobile styles (single-column / compact layout by default).
- **Tablet (`@media (min-width: 768px)`)**: Dual-column layouts, compact sidebar (`200px`), and wider spacing.
- **Desktop (`@media (min-width: 1200px)`)**: Full multi-column / 12-column grids and expanded sidebar (`240px`).
- **Accessibility**: `@media (prefers-reduced-motion: reduce)` where animations apply.
- **Forbidden**: `max-width` media queries or arbitrary pixel breakpoints.

### Canonical Feature-Prefix Registry (3–6 Letters)

Every selector in a feature stylesheet must start with `.dark ` (optional) + its folder prefix (`<prefix>`):

| Feature Folder | CSS Prefix | Feature Folder | CSS Prefix |
|----------------|------------|----------------|------------|
| `AIChat/` | `aicha-` | `Gyms/` | `gym-` |
| `Auth/` | `auth-` | `HistoryPRs/` | `hisprs-` |
| `Calendar/` | `cal-` | `MeasurementLogger/` | `mealog-` |
| `Dashboard/` | `dash-` | `SocialWall/` | `socwal-` |
| `ExercisesCard/` | `execar-` | `Tasks/` | `tasks-` |
| `Favorites/` | `fav-` | `Templates/` | `templ-` |
| `Food/` | `food-` | `WorkoutLogger/` | `worlog-` |

*Rule for future features*: Single-word names use their first 3–6 letters; compound names use the first 3 letters of each word (capped at 6 letters total, e.g. `ExercisesCard` -> `execar-`), registered in `Frontend/test/CssStandard.test.js`. Two CSS files in the same feature folder must never define duplicate class names.

### Strict CSS & JSX Rules (Enforced by `CssStandard.test.js`)

- Zero inline `style={{...}}` on DOM elements in `.js`/`.jsx` files.
- Zero `!important` declarations in CSS.
- Zero CSS ID selectors (`#...`) — use semantic class selectors (including for `Auth/useTutorial.js` `highlightSelector` targets).
- Never redefine `.ahful-*` global classes inside feature CSS files.

