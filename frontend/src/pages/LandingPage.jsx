import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  Globe,
  FileArchive,
  Lock,
  FileText,
  ArrowRight,
  CheckCircle2,
  Terminal,
  Sparkles,
  Zap,
  Crown,
  Layers,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

export default function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Top Navbar */}
      <header className="border-b border-slate-200/90 bg-white/95 backdrop-blur sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 shrink-0 group">
            <div className="w-9 h-9 rounded-xl bg-[#0F172A] text-white flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform">
              <ShieldCheck className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <div className="font-semibold text-slate-900 text-sm sm:text-base leading-none">
                Pre-Deploy Scanner
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5 hidden sm:block">
                Scan. Secure. Deploy.
              </div>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#how-it-works" className="hover:text-slate-900 transition-colors">
              How It Works
            </a>
            <a href="#capabilities" className="hover:text-slate-900 transition-colors">
              Capabilities
            </a>
            <a href="#comparison" className="hover:text-slate-900 transition-colors">
              Comparison
            </a>
            <a href="#pricing" className="hover:text-slate-900 transition-colors">
              Pricing
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            {user ? (
              <Link
                to="/dashboard"
                className="btn-premium inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
              >
                <span>Open Dashboard</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-4 py-2 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="btn-premium inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
                >
                  <span>Get Started</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-slate-50 bg-grid-subtle border-b border-slate-200">
        <div className="absolute -top-32 right-0 w-96 h-96 rounded-full bg-blue-500/10 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-32 left-0 w-96 h-96 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-8 py-14 sm:py-20 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 animate-fade-in-up">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-blue-200 text-blue-700 text-xs font-semibold mb-5 shadow-xs">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-600" />
              </span>
              <Terminal className="w-3.5 h-3.5" />
              <span>One-Click Pre-Deployment Security Gate</span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.12]">
              Catch security weaknesses{' '}
              <span className="text-blue-600">before your code goes live.</span>
            </h1>

            <p className="mt-4 text-base text-slate-600 max-w-xl leading-relaxed">
              Audit live staging URLs, TLS certificates, HTTP security headers, hardcoded secrets, and npm/PyPI CVEs in one automated pipeline.
            </p>

            <ul className="mt-6 space-y-2.5 text-sm text-slate-700 max-w-xl">
              <li className="flex items-center gap-2.5 animate-slide-in stagger-1">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Website URL checks for HTTPS, SSL/TLS expiry &amp; security headers</span>
              </li>
              <li className="flex items-center gap-2.5 animate-slide-in stagger-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Static ZIP scanning (up to 100 MB) for secrets &amp; dependency CVEs</span>
              </li>
              <li className="flex items-center gap-2.5 animate-slide-in stagger-3">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>0–100 security score, Release Gate verdict &amp; PDF/JSON reports</span>
              </li>
            </ul>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                to={user ? '/scans/new' : '/register'}
                className="btn-premium inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 shadow-sm"
              >
                <span>Start a Security Scan</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to={user ? '/dashboard' : '/login'}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-slate-50 transition-colors"
              >
                <span>{user ? 'Go to Overview' : 'Sign in to Workspace'}</span>
              </Link>
            </div>

            {/* Trust / Speed Metrics Strip */}
            <div className="mt-8 pt-6 border-t border-slate-200/80 grid grid-cols-3 gap-4 max-w-md">
              <div>
                <div className="text-lg font-bold text-slate-900">5 Engines</div>
                <div className="text-xs text-slate-500">URL, SSL, Headers, Secrets, CVEs</div>
              </div>
              <div>
                <div className="text-lg font-bold text-emerald-600">0–100 Gate</div>
                <div className="text-xs text-slate-500">PASS / WARN / BLOCK</div>
              </div>
              <div>
                <div className="text-lg font-bold text-blue-600">Zero Exec</div>
                <div className="text-xs text-slate-500">Static &amp; SSRF-safe</div>
              </div>
            </div>
          </div>

          {/* Right: Premium Interactive-Style Pipeline Preview Card */}
          <div className="lg:col-span-6 animate-fade-in-up delay-150">
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xl shadow-slate-200/60 overflow-hidden card-interactive">
              {/* Dark Navy Mock Report Header */}
              <div className="bg-[#0F172A] text-white px-5 py-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-blue-400">
                    Pre-Deployment Verification
                  </div>
                  <div className="text-sm font-semibold mt-0.5 flex items-center gap-2">
                    <span>Automated Security Pipeline</span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-xs font-semibold">
                    PASS · 94/100
                  </span>
                </div>
              </div>

              {/* Pipeline Steps */}
              <div className="p-5 space-y-2.5">
                {[
                  { label: 'HTTPS Availability & Redirect Enforcement', tool: 'WebsiteScanner', badge: 'Verified' },
                  { label: 'TLS Certificate Validity, Expiry & Protocol', tool: 'SSLScanner', badge: 'TLS 1.3' },
                  { label: 'HSTS, CSP, X-Frame-Options & Cookie Flags', tool: 'SecurityHeaderScanner', badge: 'Protected' },
                  { label: 'Hardcoded API Keys, Tokens & DB Credentials', tool: 'SecretScanner / Gitleaks', badge: '0 Leaked' },
                  { label: 'Package Vulnerabilities (npm & PyPI)', tool: 'DependencyScanner / OSV', badge: '0 CVEs' },
                ].map((row, idx) => (
                  <div
                    key={row.label}
                    className={`flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200/70 hover:bg-white hover:border-blue-200 transition-colors animate-slide-in stagger-${idx + 1}`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-medium text-slate-800 truncate">
                          {row.label}
                        </div>
                        <div className="text-[11px] font-mono text-slate-400">{row.tool}</div>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold shrink-0">
                      {row.badge}
                    </span>
                  </div>
                ))}
              </div>

              <div className="px-5 py-3 bg-slate-50 border-t border-slate-200/80 flex items-center justify-between text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-emerald-600" />
                  SSRF &amp; Zip-Slip Protected
                </span>
                <span className="font-medium text-slate-700">PDF &amp; JSON Export Ready</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-8 pt-16 pb-4">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-xs font-semibold mb-3">
            <Zap className="w-3.5 h-3.5" />
            <span>3-Step Workflow</span>
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
            From target to release verdict in seconds
          </h2>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {[
            {
              step: '01',
              icon: Globe,
              title: 'Select URL or Source ZIP',
              desc: 'Enter an authorized staging/production URL or upload a source archive (auto-filters node_modules & .git).',
            },
            {
              step: '02',
              icon: Layers,
              title: '5-Engine Automated Audit',
              desc: 'Runs HTTPS, SSL/TLS, security header, Gitleaks secret detection, and OSV dependency CVE checks.',
            },
            {
              step: '03',
              icon: FileText,
              title: 'Release Gate & PDF Report',
              desc: 'Get a 0–100 score, PASS/WARN/BLOCK verdict, exact remediation snippets, and exportable PDF/JSON.',
            },
          ].map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className={`card-interactive animate-fade-in-up stagger-${idx + 1} p-6 rounded-2xl border border-slate-200 bg-white`}
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center">
                    <Icon className="w-5 h-5 text-blue-400" />
                  </div>
                  <span className="text-xs font-mono font-bold text-slate-400">STEP {item.step}</span>
                </div>
                <h3 className="text-base font-semibold text-slate-900">{item.title}</h3>
                <p className="text-xs sm:text-sm text-slate-600 mt-1.5 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Capabilities Grid */}
      <section id="capabilities" className="max-w-7xl mx-auto px-4 sm:px-8 py-14">
        <div className="mb-10">
          <h2 className="text-2xl font-bold text-slate-900">Built for practical pre-deployment security</h2>
          <p className="text-slate-600 mt-1">
            Every finding includes severity classification, concrete evidence, and actionable remediation steps.
          </p>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            {
              icon: Globe,
              title: 'Authorized URL Scanning',
              points: ['HTTPS & redirect enforcement', 'SSL/TLS cert & header checks', 'Strict SSRF protection'],
            },
            {
              icon: FileArchive,
              title: 'Safe Source ZIP Analysis',
              points: ['Up to 100 MB ZIP archives', 'Gitleaks & OSV CVE checks', 'Zero code execution'],
            },
            {
              icon: Lock,
              title: 'Transparent 0–100 Scoring',
              points: ['Critical / High / Med / Low', 'Release Gate: PASS / WARN / BLOCK', 'Documented scope limits'],
            },
            {
              icon: FileText,
              title: 'PDF Security Reports',
              points: ['Executive score summary', 'Evidence & fix snippets', 'One-click PDF & JSON export'],
            },
          ].map((card, idx) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className={`p-6 rounded-2xl border border-slate-200 bg-white card-interactive animate-fade-in-up stagger-${idx + 1}`}
              >
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-base font-semibold text-slate-900">{card.title}</h3>
                <ul className="mt-3 space-y-1.5 text-xs text-slate-600">
                  {card.points.map((pt) => (
                    <li key={pt} className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-blue-600 shrink-0" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        {/* Comparison Matrix */}
        <div
          id="comparison"
          className="mt-14 bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs animate-fade-in-up"
        >
          <div className="px-6 py-5 border-b border-slate-200">
            <h3 className="text-lg font-bold text-slate-900">Why One-Click Pre-Deployment Scanner?</h3>
            <p className="text-sm text-slate-600 mt-0.5">
              Replaces fragmented single-purpose tools with one unified release gate.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-6 py-3 font-medium">Capability</th>
                  <th className="px-6 py-3 font-medium">SSL-Only Checkers</th>
                  <th className="px-6 py-3 font-medium">Repo-Only Scanners</th>
                  <th className="px-6 py-3 font-medium text-blue-700">Pre-Deploy Scanner</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                <tr className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-6 py-3 font-medium text-slate-900">Live URL + SSL + Security Headers</td>
                  <td className="px-6 py-3">Partial (SSL only)</td>
                  <td className="px-6 py-3 text-slate-400">No</td>
                  <td className="px-6 py-3 font-semibold text-emerald-700">Yes (All 3 engines)</td>
                </tr>
                <tr className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-6 py-3 font-medium text-slate-900">Source ZIP Secret &amp; CVE Scan</td>
                  <td className="px-6 py-3 text-slate-400">No</td>
                  <td className="px-6 py-3">Yes</td>
                  <td className="px-6 py-3 font-semibold text-emerald-700">Yes (Gitleaks + OSV)</td>
                </tr>
                <tr className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-6 py-3 font-medium text-slate-900">SSRF &amp; Zip-Slip Self-Protection</td>
                  <td className="px-6 py-3 text-slate-400">N/A</td>
                  <td className="px-6 py-3 text-slate-400">Varies</td>
                  <td className="px-6 py-3 font-semibold text-emerald-700">Built-in &amp; Tested</td>
                </tr>
                <tr className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-6 py-3 font-medium text-slate-900">Release Gate Verdict + Fix Snippets + PDF</td>
                  <td className="px-6 py-3 text-slate-400">No</td>
                  <td className="px-6 py-3 text-slate-400">No</td>
                  <td className="px-6 py-3 font-semibold text-emerald-700">Included</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Simple Pricing CTA Banner */}
        <div
          id="pricing"
          className="mt-14 rounded-2xl bg-[#0F172A] text-white p-8 sm:p-10 flex flex-wrap items-center justify-between gap-6 shadow-xl"
        >
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-xs font-semibold mb-3">
              <Crown className="w-3.5 h-3.5" />
              <span>Start Free · Unlock Pro for ₹19</span>
            </div>
            <h3 className="text-2xl font-bold tracking-tight">
              Run 2 free security audits, or unlock unlimited Pro scans for ₹19.
            </h3>
            <p className="text-sm text-slate-300 mt-2">
              Instant activation via Cashfree UPI, QR, or Card with full PDF &amp; JSON assessment reports.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to={user ? '/scans/new' : '/register'}
              className="btn-premium inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
            >
              <Sparkles className="w-4 h-4" />
              <span>{user ? 'Launch New Scan' : 'Create Free Account'}</span>
            </Link>
            <Link
              to={user ? '/upgrade' : '/login'}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-slate-700 text-slate-200 text-sm font-semibold hover:bg-slate-800 transition-colors"
            >
              <span>{user ? 'View Pro Plan' : 'Sign In'}</span>
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 py-8 text-center text-xs text-slate-500">
        One-Click Pre-Deployment Security Scanner — Scan. Secure. Deploy. Only scan systems you are authorized to test.
      </footer>
    </div>
  );
}
