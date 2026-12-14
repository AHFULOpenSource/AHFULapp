# Firebase Hosting, Domains & Production CI/CD Guide

This guide documents AHFUL’s local-first development model, split Production deployment pipeline (**Firebase Hosting** for `Frontend/` + **GCP VM** for `Backend/`), Workload Identity Federation setup, domain configuration, and ad-hoc preview channels.

---

## 1. Local-First Development & `main` → `Production` Flow

- **100% local contributor workflow:** Contributors do **not** need Firebase Hosting credentials, GCP VM SSH access, or hosted preview environments. Local `Frontend` (`http://localhost:5173`) and `Backend` (`http://localhost:5000`) work out of the box against local MongoDB.
- **Environment-driven URLs:**
  - **Frontend (`Frontend/src/ApiConfig.js`):** Defaults `API_BASE_URL` to `http://localhost:5000/api` when `VITE_API_BASE_URL` is unset. Production CI injects `VITE_API_BASE_URL=https://api.ahful.app/api` during `vite build`.
  - **Backend (`Backend/AHFULbackend.py`):** Reads `CORS_ORIGINS` from `Backend/.env`, falling back to `http://localhost:5173,http://localhost:5000` locally.
- **Releasing changes:**
  1. Feature branches merge via Pull Request into `main`.
  2. When ready to release, open a Pull Request directly from `main` → `Production`.
  3. Merging into `Production` triggers `.github/workflows/deploy-production.yml`.

---

## 2. CI/CD Workflows & Pre-Merge Vulnerability Gates

### Pre-Merge CI Checks (`.github/workflows/ci-checks.yml`)
Runs automatically on Pull Requests targeting `main` or `Production` (and pushes to `main`):
- **`frontend-checks`:** `npm ci`, `npm test`, `npm run build`, and `npm audit --audit-level=high`.
- **`backend-checks`:** `python3 -m compileall` across Backend modules, `CheckPascalCase.py` (advisory for legacy files), and `pip-audit -r Backend/requirements.txt`.

> **Recommended GitHub Branch Protection:** Enable **Require status checks to pass before merging** on `Production` (and `main`) and select `frontend-checks` and `backend-checks` so failed tests or High/Critical dependency vulnerabilities block merges automatically.

*(Note: `.github/workflows/RouteTesting.yml` remains separate for Backend MongoDB route integration tests.)*

### Path-Filtered Production Deployment (`.github/workflows/deploy-production.yml`)
Runs on push/merge to `Production` (or manual `workflow_dispatch` with `deploy_frontend` / `deploy_backend` toggles):
- **`changes` job:** Uses `dorny/paths-filter@v3` to check whether `Frontend/**` or `Backend/**` changed.
- **`deploy-frontend` job** *(runs only when `Frontend/**` changed)*:
  - Runs `npm ci`, `npm test`, and `npm run build` (`VITE_API_BASE_URL=https://api.ahful.app/api`).
  - Authenticates to GCP via **Workload Identity Federation** (`google-github-actions/auth@v2`) and deploys `Frontend/dist` to Firebase Hosting (`live`).
  - Never connects to the GCP VM.
- **`deploy-backend` job** *(runs only when `Backend/**` changed)*:
  - Connects to the GCP VM via SSH, pulls `Production`, installs `Backend/requirements.txt` in the VM’s Python environment, restarts the systemd service, and verifies `systemctl is-active`.
  - Never touches Firebase Hosting.

---

## 3. Ad-Hoc UI Preview Channels (CLI-Only)

On the rare occasion a maintainer does want to share a temporary UI preview URL, one local CLI command (`firebase hosting:channel:deploy preview --expires 7d`) works ad hoc—no automated CI channel workflow to maintain.

### Example Usage (Maintainers with `roles/firebasehosting.admin`)

```bash
# Build Frontend and deploy an ad-hoc 7-day preview channel:
npm --prefix Frontend run build
(cd Frontend && firebase hosting:channel:deploy preview --expires 7d)
```

> **Important Backend Session Note:** Preview channels run on `https://hello-world-311604--preview-<hash>.web.app`. Because Production Backend (`api.ahful.app`) sets `SameSite=Strict` cookies and restricts `CORS_ORIGINS` to `https://www.ahful.app`, `*.web.app` preview URLs are meant for **static UI, layout, PWA, and CSP header previews** rather than authenticated `api.ahful.app` sessions.

### Further Reading
- Firebase Hosting Preview Channels: https://firebase.google.com/docs/hosting/manage-hosting-resources#preview-channels
- Firebase Hosting Custom Domains & Apex Redirects: https://firebase.google.com/docs/hosting/custom-domain
- Firebase Auth Custom `authDomain` & Redirect Best Practices: https://firebase.google.com/docs/auth/web/redirect-best-practices
- Google Cloud Workload Identity Federation for GitHub Actions: https://cloud.google.com/iam/docs/workload-identity-federation-with-deployment-pipelines#github-actions
- Firebase Hosting Predefined IAM Roles (`roles/firebasehosting.admin`): https://firebase.google.com/docs/projects/iam/roles-predefined-product#hosting
- GitHub Protected Branches & Required Status Checks: https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches

---