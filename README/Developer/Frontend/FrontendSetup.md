## Frontend Setup

### External Requirements

- **Node.js** (version 18+ required for Vite 8)
  - Download from: https://nodejs.org/ (choose the LTS version)
  - Verify installation:
    ```bash
    node --version
    npm --version
    ```
- **npm** (ships with Node.js, no separate install needed)
- **Git** (for cloning the repository)
  - Download from: https://git-scm.com/downloads
  - Verify installation:
    ```bash
    git --version
    ```
- A modern web browser (Chrome, Firefox, Edge, etc.)
- Internet connection (for npm packages and API connections)

### Install Dependencies and Run

- **Navigate to the Frontend folder**
  ```bash
  cd Frontend
  ```

- **Install dependencies** (downloads all packages listed in `package.json`)
  ```bash
  npm install
  ```

- **Start the development server** (Vite with hot module replacement)
  ```bash
  npm run dev
  ```

- **Access the application**
  - Open your browser to the URL shown in the terminal (typically `http://localhost:5173`)
  - Press `Ctrl+C` in the terminal to stop the server

### Build for Production & Deployment

```bash
npm run build
```

Output will be in the `dist/` folder. Local development stays 100% local (`http://localhost:5173` ↔ `http://localhost:5000`); production deploys and ad-hoc Firebase Hosting preview channels are documented in [Firebase Hosting & Production CI/CD](FirebaseHostingAndDeploy.md).

### Images & Static Assets (`images/` vs. `public/`)

- **UI/component images (`Frontend/images/`)**: `import` these directly in JS/JSX/CSS so Vite verifies paths at build time and outputs cache-busted hashed files into `dist/assets/`.
- **Fixed-URL / OS / Firebase assets (`Frontend/public/`)**: Keep the folder lowercase `public/`. Vite copies files here verbatim into `dist/` without hashing—use this only for files fetched at root-relative URLs like `/firebase-messaging-sw.js`, `/manifest.webmanifest`, `/apple-touch-icon.png`, and PWA/notification icons. See [Frontend File Structure](FileStructure.md#static-assets--images-images-vs-public) for details on how this interacts with Vite and Firebase Hosting.

### Testing

Run the Frontend test suite from `Frontend/`:

```bash
npm test
```

This runs Node's built-in test runner (`node --test 'test/**/*.test.js'`) against all Frontend test suites in `Frontend/test/`, including `CssStandard.test.js` (4-layer CSS compliance, 1:1 dark/light token parity, feature-prefix scoping, inline-style ban, PascalCase `.css` filenames, and case-sensitive relative import resolution).

### Linting & Code Standards

- Follow the naming, CSS, and code style conventions in [Coding Style & Linting](../CodingStyle.md) when creating new files or features.
- `Frontend/eslint.config.cjs` documents the target JS/JSX ESLint naming and import rules; ESLint dependencies are not installed in `Frontend/package.json` or CI, so `npm --prefix Frontend test` (`CssStandard.test.js`) enforces file-naming, case-sensitive relative imports, and CSS standards directly without additional dependencies.

### Environment Variables

Optional `Frontend/.env` variable:

- `VITE_API_BASE_URL` *(optional locally; defaults to `http://localhost:5000/api` via `Frontend/src/ApiConfig.js`, and set to `https://api.ahful.app/api` during Production CI builds)*

### CSS & Styling Structure (4-Layer Mobile-First)

- **Layer 1 — Theme tokens (`Frontend/src/Stylesheets/Themes/`)**: `Lightmode.css` (`:root`) and `Darkmode.css` (`.dark`) define design tokens (`--color-*`, `--gradient-*`, `--text-*`, `--border-*`, `--radius-*`, `--shadow-*`, `--accent-*`, `--space-*`, `--z-*`, overlays, tints) with 1:1 key parity.
- **Layer 2 — Base & Shell (`Frontend/src/Stylesheets/Base.css`, `Layout.css`)**: Zero-specificity defaults, global `border-box`, and the mobile-first `.ahful-*` app shell (header, centered hamburger `X`, opaque full-screen mobile drawer, persistent tablet/desktop sidebar, footer, loading, TOS, `.solo-page-container`, `.dual-page-*`) using `@media (min-width: 768px)` and `@media (min-width: 1200px)`.
- **Layer 3 — Shared components (`Frontend/src/Stylesheets/Components.css`)**: Reusable `.ahful-card*`, `.ahful-grid*`, `.ahful-btn*`, `.ahful-form*`, `.ahful-modal-*`, `.ahful-alert-*`, `.ahful-badge`, `.ahful-todo-*`, and standardized left/right floating action buttons (`.ahful-fab`, `.ahful-fab-left`, `.ahful-fab-right`).
- **Layer 4 — Feature stylesheets (`Frontend/src/<Feature>/*.css`)**: Co-located `PascalCase` CSS files inside all 14 feature folders, imported by their feature components (global Layers 1–3 are imported once in `Frontend/src/Main.jsx`).
- **Guidelines for changes**:
  - Use design tokens (`var(--...)`) from `Frontend/src/Stylesheets/Themes/` — zero hardcoded hex, `rgb()`, `rgba()`, or named colors outside `Themes/`
  - Reuse `.ahful-*` layout/component primitives before adding feature CSS
  - Scope every class in feature stylesheets with its registered 3–6 letter prefix (`CodingStyle.md`), and avoid duplicate class definitions across files
  - Write mobile-first base rules (`< 768px`) and expand only with `@media (min-width: 768px)` and `@media (min-width: 1200px)` (no `max-width` queries)
  - Never use inline `style={{...}}`, `!important`, or CSS ID selectors
  - Let `.dark` in `Darkmode.css` handle dark mode overrides automatically and test both light and dark modes manually across Mobile, Tablet, and Desktop viewports

### Muscle Map Library

We use `react-muscle-highlighter` for the muscle map feature.  
Credit to: [soroojshehryar](https://github.com/soroojshehryar/react-muscle-highlighter?tab=readme-ov-file)
