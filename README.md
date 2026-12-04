<div align="center">

# One-Click Pre-Deployment Security Scanner

### *Scan. Secure. Deploy.*

An automated pre-deployment security analysis SaaS platform that audits authorized web URLs and source-code ZIP archives in one click—delivering a transparent **0–100 Release Readiness Gate**, actionable remediation snippets, and executive **PDF / JSON** reports before your code goes live.

[![Live Platform](https://img.shields.io/badge/Live%20Platform-one--click--security--scanner.vercel.app-0F172A?style=for-the-badge&logo=vercel&logoColor=white)](https://one-click-security-scanner.vercel.app)
[![Frontend](https://img.shields.io/badge/Frontend-React%20%2B%20Vite%20%2B%20Tailwind-2563EB?style=for-the-badge&logo=react&logoColor=white)](https://react.dev)
[![Backend](https://img.shields.io/badge/Backend-Node.js%20%2B%20Express-10B981?style=for-the-badge&logo=node.js&logoColor=white)](https://nodejs.org)
[![Database](https://img.shields.io/badge/Database-PostgreSQL%20%2B%20Prisma-1E293B?style=for-the-badge&logo=prisma&logoColor=white)](https://www.prisma.io)

[Live App](https://one-click-security-scanner.vercel.app) · [Architecture](#architecture--project-structure) · [Scanning Engines](#5-engine-verification-pipeline) · [API Reference](#api-reference) · [Local Setup](#local-installation--setup)

</div>

---

## Executive Overview

Modern engineering teams ship fast, yet pre-deployment security checks remain fragmented across manual SSL checkers, header testers, secret scanners, and dependency auditors. **One-Click Pre-Deployment Security Scanner** unifies all of them into a single, safe, cloud-native release gate:

- **One-Click URL & Source ZIP Auditing** — Audit live staging/production URLs or upload source archives (with automatic client-side filtering of `node_modules/`, `.git/`, and binary assets via JSZip).
- **0–100 Release Readiness Gate** — Deduplicates findings and issues a clear **`PASS`**, **`WARN`**, or **`BLOCK`** verdict.
- **Deterministic + AI-Ready Remediation** — Every finding includes concrete evidence, severity classification, and a 5-part fix & verification guide.
- **Executive Compliance Exports** — One-click **PDFKit** security assessment reports and raw **JSON** exports.
- **Built-In Workspace & Billing** — JWT + Google OAuth 2.0 authentication, **2 free audits** per account, and **₹19 Pro Unlimited** unlock via Cashfree (UPI / QR / Card).

---

## 5-Engine Verification Pipeline

| Engine | Target | What It Audits |
| :--- | :--- | :--- |
| **`WebsiteScanner`** | Live URL | HTTPS availability, HTTP-to-HTTPS redirect enforcement, cookie security flags (`Secure`, `HttpOnly`, `SameSite`) |
| **`SSLScanner`** | Live URL | TLS protocol version, certificate chain validity, issuer inspection, and expiration warnings |
| **`SecurityHeaderScanner`** | Live URL | `Strict-Transport-Security`, `Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, and CORS |
| **`SecretScanner`** | Source ZIP | Hardcoded API keys, AWS/GitHub/Stripe tokens, private keys, and DB connection URIs (`gitleaks` CLI + deterministic regex fallback) |
| **`DependencyScanner`** | Source ZIP | Known CVEs across `package.json`, `package-lock.json`, and `requirements.txt` (`osv-scanner` CLI + OSV.dev REST API fallback) |

---

## Transparent Risk Scoring (0–100)

The `RiskAnalysisEngine` starts at **100**, deduplicates findings by rule and affected resource, and deducts points per severity (floored at `0`):

| Severity | Point Deduction | Release Gate Impact |
| :--- | :---: | :--- |
| **CRITICAL** | `-25` | Triggers **`BLOCK`** |
| **HIGH** | `-15` | Triggers **`BLOCK`** or **`WARN`** |
| **MEDIUM** | `-8` | Triggers **`WARN`** |
| **LOW** | `-3` | Informational / Hygiene |

> **Important Scope Note:** Automated pre-deployment checks cannot guarantee the absence of business-logic flaws, broken access control, or zero-day vulnerabilities. A `100/100` score is **not** proof that an application is completely secure.

---

## Security-First Guardrails

Because this is a cybersecurity platform, the scanner itself enforces strict defensive boundaries:

- **Strict SSRF Defense** — Blocks `localhost`, loopback, private IPv4/IPv6 ranges, and cloud metadata endpoints (`169.254.169.254`), including DNS resolution and redirect-chain validation.
- **Safe Archive Handling** — Verifies ZIP magic bytes, enforces file size and file count limits, blocks Zip-Slip path traversal and symlinks, **never executes uploaded code**, and auto-cleans temporary files.
- **Auth & API Hardening** — `bcrypt` (12 rounds) password hashing, JWT Bearer sessions, Google OAuth 2.0, `helmet` security headers, Zod input validation, Express rate limiting, and credential-redacted logging.

---

## Architecture & Project Structure

```text
One-Click-/
├── frontend/                        # React 18 + Vite + Tailwind CSS + Recharts + JSZip
│   ├── src/
│   │   ├── components/              # ProtectedRoute, StatusBadge, SeverityBadge, GoogleAuthButton
│   │   ├── hooks/                   # AuthContext & zero-wait cached session hook (useAuth)
│   │   ├── layouts/                 # DashboardLayout with account menu & animated logout modal
│   │   ├── pages/                   # Landing, Login, Register, Overview, New Scan, Progress, Results,
│   │   │                            # Vulnerability Details, History, Reports, Profile (4-tab), Upgrade, Admin
│   │   ├── services/                # Axios client & API wrappers
│   │   └── utils/                   # Formatters, PDF download, SWR cache, route prefetcher
│   └── vite.config.js               # Vendor chunk splitting (react, recharts, jszip, lucide)
├── backend/                         # Node.js + Express + Prisma + PDFKit
│   ├── prisma/
│   │   └── schema.prisma            # PostgreSQL schema (User, Project, Scan, Vulnerability, ScanReport, ScanLog)
│   ├── src/
│   │   ├── config/                  # Env configuration & Prisma client
│   │   ├── controllers/             # Auth, Projects, Scans, Vulnerabilities, Dashboard, Billing, Admin
│   │   ├── middleware/              # JWT auth, RBAC, Multer upload, rate limiter, error handler
│   │   ├── routes/                  # Modular REST API routes
│   │   ├── services/                # Scan orchestrator, PDFKit generator, AI explanation, scanners/
│   │   └── utils/                   # SSRF guard, ZIP extractor, logger
│   └── tests/                       # Security & engine unit tests
├── vercel.json                      # Vercel Services multi-service routing (Express + Vite SPA)
└── .env.example
```

---

## API Reference

| Domain | Endpoints |
| :--- | :--- |
| **Auth** | `POST /api/auth/register` · `POST /api/auth/login` · `GET /api/auth/google` · `GET /api/auth/profile` · `PATCH /api/auth/profile` · `PATCH /api/auth/password` |
| **Projects** | `POST /api/projects` · `GET /api/projects` · `GET /api/projects/:id` |
| **Scans** | `POST /api/scans/url` · `POST /api/scans/upload` · `GET /api/scans` · `GET /api/scans/:id` · `GET /api/scans/:id/status` |
| **Findings & Reports** | `GET /api/scans/:id/vulnerabilities` · `GET /api/vulnerabilities/:id` · `GET /api/scans/:id/report` |
| **Dashboard & Billing** | `GET /api/dashboard/summary` · `GET /api/dashboard/activity` · `GET /api/billing/status` · `POST /api/billing/cashfree/order` · `POST /api/billing/cashfree/verify` |
| **Admin (RBAC)** | `GET /api/admin/users` · `PATCH /api/admin/users/:id/role` · `GET /api/admin/scans` · `GET /api/admin/system-status` |

---

## Local Installation & Setup

### 1. Prerequisites
- **Node.js 20+**
- **PostgreSQL** database (e.g., Supabase or local Postgres)
- Optional CLI scanners on `PATH`: `gitleaks`, `osv-scanner`

### 2. Configure Environment
Copy `.env.example` to `backend/.env` and configure your database, JWT, OAuth, and Cashfree keys:

```env
DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/postgres"
JWT_SECRET="replace-with-a-strong-random-64-char-secret"
FRONTEND_URL="http://localhost:5173"
CASHFREE_APP_ID="your-cashfree-app-id"
CASHFREE_SECRET_KEY="your-cashfree-secret-key"
```

### 3. Database & Backend Startup
```bash
cd backend
npm install
npx prisma generate
npx prisma migrate deploy
npm run dev
```

### 4. Frontend Startup
```bash
cd frontend
npm install
npm run dev
```
Open **`http://localhost:5173`**.

---

## Testing & Verification

```bash
# Backend security & scanner tests
cd backend && npm test

# Frontend production build
cd frontend && npm run build
```

---

## Deployment

Configured for **Vercel Services** via [`vercel.json`](./vercel.json):
- **Frontend**: Vite static build (`frontend/dist`) served on the global edge CDN.
- **Backend**: Express serverless entrypoint (`backend/src/app.js`) mapped under `/api/(.*)`.
- **Database**: Hosted PostgreSQL (Supabase) connected via `DATABASE_URL`.

---

<div align="center">

**One-Click Pre-Deployment Security Scanner** — *Only scan websites and repositories you own or have explicit written authorization to test.*

</div>
