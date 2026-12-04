<div align="center">

<img src="./docs/hero-banner.svg" alt="One-Click Pre-Deployment Security Scanner — Scan. Secure. Deploy." width="100%" />

<br /><br />

*An executive-grade automated security verification gate that inspects live staging URLs and source-code archives in one click—delivering a transparent **0–100 Release Readiness Score**, deterministic remediation playbooks, and audit-ready **PDF / JSON** reports.*

<br />

[![Live Production](https://img.shields.io/badge/LIVE%20APP-one--click--security--scanner.vercel.app-0F172A?style=for-the-badge&logo=vercel&logoColor=38BDF8)](https://one-click-security-scanner.vercel.app)
[![Frontend](https://img.shields.io/badge/UI-React%2018%20%C2%B7%20Vite%20%C2%B7%20Tailwind-2563EB?style=for-the-badge&logo=react&logoColor=white)](https://react.dev)
[![Backend](https://img.shields.io/badge/API-Node.js%20%C2%B7%20Express%20%C2%B7%20PDFKit-047857?style=for-the-badge&logo=node.js&logoColor=white)](https://nodejs.org)
[![Database](https://img.shields.io/badge/DATA-PostgreSQL%20%C2%B7%20Prisma%20ORM-1E293B?style=for-the-badge&logo=prisma&logoColor=white)](https://www.prisma.io)
[![Payments](https://img.shields.io/badge/BILLING-Cashfree%20UPI%20%C2%B7%20Card-4F46E5?style=for-the-badge)](https://www.cashfree.com)

<br />

[**Launch Live App →**](https://one-click-security-scanner.vercel.app) &nbsp;·&nbsp; [**Architecture**](#-system-architecture) &nbsp;·&nbsp; [**5-Engine Pipeline**](#-5-engine-verification-pipeline) &nbsp;·&nbsp; [**Product Suite**](#-platform-suite) &nbsp;·&nbsp; [**API Surface**](#-api-surface) &nbsp;·&nbsp; [**Quick Start**](#-local-installation--setup)

<br />

</div>

---

> **Why It Exists** — Modern teams ship daily, yet pre-release security remains scattered across manual SSL tools, header inspectors, secret grep scripts, and CVE trackers. **One-Click Pre-Deployment Security Scanner** unifies all five layers into a single, hardened release gate—stopping leaked credentials, weak TLS, missing security headers, and vulnerable packages *before* production.

---

## ✦ System Architecture

```mermaid
flowchart LR
    U["Developer Browser<br/>React · Vite · JSZip"] -->|HTTPS / JWT| V["Vercel Edge &<br/>Express REST API"]
    V -->|URL Audit| W["Website · SSL ·<br/>Header Scanners"]
    V -->|Static ZIP| S["Secret & Dependency<br/>Scanners (No Exec)"]
    W --> R["RiskAnalysisEngine<br/>0–100 Release Gate"]
    S --> R
    R --> DB[("Supabase PostgreSQL<br/>Prisma ORM")]
    R --> PDF["PDFKit & JSON<br/>Report Exporter"]
```

---

## ✦ 5-Engine Verification Pipeline

| # | Engine | Scope | Security Checks & Fallbacks |
| :-: | :--- | :--- | :--- |
| **01** | **`WebsiteScanner`** | Live URL | HTTPS reachability, HTTP-to-HTTPS redirect enforcement, cookie flags (`Secure`, `HttpOnly`, `SameSite`) |
| **02** | **`SSLScanner`** | Live URL | TLS protocol version, certificate chain validity, issuer metadata, and expiration threshold alerts |
| **03** | **`SecurityHeaderScanner`** | Live URL | `Strict-Transport-Security`, `Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, CORS |
| **04** | **`SecretScanner`** | Source ZIP | Exposed API keys, AWS/GitHub/Stripe tokens, private keys, and DB URIs (`gitleaks` CLI + deterministic regex fallback) |
| **05** | **`DependencyScanner`** | Source ZIP | Known CVEs in `package.json`, `package-lock.json`, and `requirements.txt` (`osv-scanner` CLI + OSV.dev API fallback) |

---

## ✦ Transparent Risk Scoring & Release Gate

Every scan begins at **100**, deduplicates findings by rule and affected resource, and applies deterministic deductions (floored at `0`):

| Severity | Deduction | Release Gate Impact | Remediation Output |
| :--- | :---: | :--- | :--- |
| **CRITICAL** | `-25 pts` | **`BLOCK`** | Evidence + 5-step fix & verification guide |
| **HIGH** | `-15 pts` | **`BLOCK` / `WARN`** | Evidence + 5-step fix & verification guide |
| **MEDIUM** | `-8 pts` | **`WARN`** | Configuration hardening snippet |
| **LOW** | `-3 pts` | **`PASS` / Hygiene** | Best-practice recommendation |

> **Scope & Transparency:** Automated pre-deployment checks cannot guarantee the absence of business-logic flaws, broken access control, or zero-day vulnerabilities. A `100/100` score is **never** presented as proof of complete security.

---

## ✦ Security-First Engineering

The scanner itself is hardened as a production security boundary:

- **SSRF & Redirect Shield** — Blocks `localhost`, loopback, private IPv4/IPv6 CIDRs, and cloud metadata IPs (`169.254.169.254`), with DNS resolution and redirect-chain checks.
- **Zero-Execution Archive Sandbox** — Validates ZIP magic bytes, enforces file count and size caps, rejects Zip-Slip traversal and symlinks, **never executes uploaded code**, and auto-purges temporary directories.
- **Identity & API Hardening** — `bcrypt` (12 rounds), JWT Bearer tokens, Google OAuth 2.0, `helmet` headers, Zod request schemas, Express rate limiting, and credential-redacted logging.
- **Sub-Second UX Architecture** — Code-split Vite vendor chunks (`react`, `recharts`, `jszip`, `lucide`), idle/hover route prefetching, and `sessionStorage` SWR caching for immediate menu transitions.

---

## ✦ Platform Suite

| Workspace View | Highlights |
| :--- | :--- |
| **Landing & Auth** | Split-screen SaaS hero, live 5-engine preview, password strength meter, visibility toggles, and Google OAuth |
| **Security Overview** | 0–100 radial score ring, 1-click quick URL launcher with presets, colored KPI cards, and Recharts analytics |
| **New Scan Wizard** | Website URL & Source ZIP modes with client-side `node_modules/` & `.git/` auto-filtering |
| **Live Progress & Results** | Shimmer progress bar, `PASS / WARN / BLOCK` Release Gate banner, severity filters, and deep remediation views |
| **History & Reports** | Searchable audit log, CSV export, 1-click re-scan, and downloadable PDFKit / JSON compliance reports |
| **Account & Preferences** | 4-tab console (**My Profile**, **Account**, **Security**, **Support**) with copyable diagnostics & password controls |
| **Admin Console & Billing** | RBAC user management, scanner health monitor, DB latency telemetry, and **Cashfree ₹19 Pro** UPI/Card checkout |

---

## ✦ API Surface

| Domain | Endpoints |
| :--- | :--- |
| **Authentication** | `POST /api/auth/register` · `POST /api/auth/login` · `GET /api/auth/google` · `GET /api/auth/profile` · `PATCH /api/auth/profile` · `PATCH /api/auth/password` |
| **Projects & Scans** | `POST /api/projects` · `GET /api/projects` · `POST /api/scans/url` · `POST /api/scans/upload` · `GET /api/scans` · `GET /api/scans/:id/status` |
| **Findings & PDF** | `GET /api/scans/:id/vulnerabilities` · `GET /api/vulnerabilities/:id` · `GET /api/scans/:id/report` |
| **Telemetry & Billing** | `GET /api/dashboard/summary` · `GET /api/dashboard/activity` · `GET /api/billing/status` · `POST /api/billing/cashfree/order` · `POST /api/billing/cashfree/verify` |
| **Admin (RBAC)** | `GET /api/admin/users` · `PATCH /api/admin/users/:id/role` · `GET /api/admin/scans` · `GET /api/admin/system-status` |

---

## ✦ Project Structure

```text
One-Click-/
├── frontend/                  # React 18 · Vite · Tailwind CSS · Recharts · JSZip
│   ├── src/
│   │   ├── components/        # ProtectedRoute, StatusBadge, SeverityBadge, GoogleAuthButton
│   │   ├── hooks/             # AuthContext & instant cached session hook
│   │   ├── layouts/           # DashboardLayout with account dropdown & animated logout modal
│   │   ├── pages/             # 14 route views (Overview, Scan Wizard, Results, 4-Tab Profile, Admin, Upgrade)
│   │   └── utils/             # Formatters, PDF download, SWR cache, route prefetcher
│   └── vite.config.js         # Manual vendor chunk splitting
├── backend/                   # Node.js · Express · Prisma ORM · PDFKit
│   ├── prisma/schema.prisma   # PostgreSQL schema (User, Project, Scan, Vulnerability, ScanReport, ScanLog)
│   ├── src/
│   │   ├── controllers/       # Auth, Projects, Scans, Vulnerabilities, Dashboard, Billing, Admin
│   │   ├── middleware/        # JWT auth, RBAC, Multer upload, rate limiter, centralized error handler
│   │   ├── services/          # Scan orchestrator, PDFKit engine, AI/deterministic explainer, scanners/
│   │   └── utils/             # SSRF guard, ZIP extractor, redacted logger
│   └── tests/                 # Automated security & scanner tests
└── vercel.json                # Vercel Services unified Express + Vite SPA deployment
```

---

## ✦ Local Installation & Setup

<details>
<summary><b>Click to expand prerequisites, environment configuration, and startup commands</b></summary>

<br />

### 1. Prerequisites
- **Node.js 20+**
- **PostgreSQL** database (e.g., Supabase or local Postgres)
- Optional CLI scanners on `PATH`: `gitleaks`, `osv-scanner`

### 2. Environment (`backend/.env`)
```env
DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/postgres"
JWT_SECRET="replace-with-a-strong-random-64-char-secret"
FRONTEND_URL="http://localhost:5173"
CASHFREE_APP_ID="your-cashfree-app-id"
CASHFREE_SECRET_KEY="your-cashfree-secret-key"
```

### 3. Database & Backend
```bash
cd backend
npm install
npx prisma generate
npx prisma migrate deploy
npm run dev
```

### 4. Frontend
```bash
cd frontend
npm install
npm run dev
```

### 5. Tests & Production Build
```bash
cd backend && npm test
cd frontend && npm run build
```

</details>

---

## ✦ Deployment

Deployed natively on **Vercel Services** via [`vercel.json`](./vercel.json):
- **Frontend** — Vite static bundle served from Vercel's global edge CDN.
- **Backend** — Express serverless entrypoint (`backend/src/app.js`) routed under `/api/(.*)`.
- **Database** — Hosted PostgreSQL (Supabase) connected via `DATABASE_URL`.

---

<div align="center">

<sub>**One-Click Pre-Deployment Security Scanner** · Built for responsible pre-deployment verification. Only scan targets you own or have explicit written authorization to test.</sub>

</div>
