# One-Click Pre-Deployment Security Scanner

**Tagline:** *Scan. Secure. Deploy.*

An automated pre-deployment security analysis SaaS platform that helps developers detect security weaknesses in authorized web URLs and source-code ZIP archives before deploying to production.

---

## Key Features

- **JWT Authentication & RBAC**: Registration, login, bcrypt password hashing, protected routes, user profile, and Admin Console.
- **Website URL Security Scanning**:
  - HTTPS availability & HTTP-to-HTTPS redirect enforcement (`WebsiteScanner`)
  - SSL/TLS certificate validity, expiry warnings, and protocol checks (`SSLScanner`)
  - HTTP security headers: HSTS, CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, CORS (`SecurityHeaderScanner`)
  - Strict SSRF protection blocking localhost, private IPv4/IPv6 ranges, cloud metadata endpoints (`169.254.169.254`), and redirect-based SSRF.
- **Source Code ZIP Scanning**:
  - Magic-byte verification, file size/count limits, Zip-Slip path traversal protection, symlink rejection, and automatic temporary file cleanup.
  - Never executes uploaded source code.
  - **Secret Detection**: Uses `gitleaks` CLI when available, with a built-in deterministic pattern scanner fallback (`SecretScanner`).
  - **Dependency Vulnerability Checks**: Uses `osv-scanner` CLI when available, with an OSV.dev REST API fallback for `package.json`, `package-lock.json`, and `requirements.txt` (`DependencyScanner`).
- **Transparent Risk Scoring (0–100)**: Deduplicates findings and deducts points by severity (`CRITICAL: -25`, `HIGH: -15`, `MEDIUM: -8`, `LOW: -3`), floored at `0`, with explicit scoring limitations.
- **AI / Deterministic Security Explanations**: 5-part remediation guide (*What is the issue, Why it matters, Possible impact, How to fix, How to verify*) grounded strictly in scanner evidence.
- **PDF Security Assessment Reports**: Downloadable PDFKit reports with executive overview, severity summary, evidence, remediation steps, and limitations.
- **Admin Dashboard**: User role management, platform scan activity, failure monitoring, and scanner health diagnostics.

---

## Project Structure

```
security-scanner/
├── frontend/                  # React + Vite + Tailwind CSS + Recharts
│   └── src/
│       ├── components/        # Reusable UI badges & route guards
│       ├── hooks/             # Auth context & hook
│       ├── layouts/           # Responsive sidebar layout
│       ├── pages/             # 12 application pages
│       ├── services/          # Axios API client
│       └── utils/             # Formatters & PDF download helper
├── backend/                   # Node.js + Express + Prisma + PDFKit
│   ├── prisma/
│   │   ├── schema.prisma      # MySQL schema (6 models)
│   │   └── migrations/        # Initial SQL migration
│   ├── src/
│   │   ├── config/            # Env & Prisma singleton
│   │   ├── controllers/       # Route handlers
│   │   ├── middleware/        # Auth, RBAC, rate limiting, Multer upload, errors
│   │   ├── routes/            # REST API routes
│   │   ├── services/          # Orchestrator, PDFKit, AI explanation, scanners/
│   │   └── utils/             # SSRF protection, ZIP security, redacted logger
│   ├── tests/                 # Automated security & engine tests
│   ├── uploads/               # Ephemeral ZIP staging (auto-cleaned)
│   └── reports/               # Generated PDF reports
├── .env.example
└── .gitignore
```

---

## Local Installation & Setup

### 1. Prerequisites
- Node.js 20+
- MySQL 8.0+ (running locally or hosted)
- Optional CLI scanners on `PATH`: `gitleaks`, `osv-scanner`

### 2. Configure Environment
Copy `.env.example` to `backend/.env` and update `DATABASE_URL` and `JWT_SECRET`:
```env
DATABASE_URL="mysql://root:password@localhost:3306/security_scanner"
JWT_SECRET="replace-with-a-strong-random-64-char-secret"
```

### 3. Database Setup (MySQL + Prisma)
Create the `security_scanner` database in MySQL, then run:
```bash
cd backend
npm install
npx prisma generate
npx prisma migrate deploy
```

### 4. Start Backend & Frontend
Terminal 1 (Backend):
```bash
cd backend
npm run dev
```
Terminal 2 (Frontend):
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.

---

## Running Tests

Backend unit & security tests:
```bash
cd backend
npm test
```

Frontend production build check:
```bash
cd frontend
npm run build
```

---

## Deployment

- **Frontend (Vercel)**: Set root directory to `frontend`, build command `npm run build`, output directory `dist`, and configure `VITE_API_URL` to your Render backend URL (`/api`).
- **Backend (Render)**: Set root directory to `backend`, build command `npm install && npx prisma generate && npx prisma migrate deploy`, start command `npm start`, and configure `DATABASE_URL`, `JWT_SECRET`, and `FRONTEND_URL`.
- **Database**: Any MySQL 8.0+ compatible hosted database (e.g., Railway, Aiven, PlanetScale, AWS RDS).

---

## Limitations & Disclaimer
- Automated pre-deployment checks cannot guarantee the absence of business-logic flaws, broken access control, or zero-day vulnerabilities.
- A high security score (e.g., 100/100) is **not** proof that a website or codebase is completely secure.
- Only scan URLs and repositories you own or have explicit written authorization to test.
