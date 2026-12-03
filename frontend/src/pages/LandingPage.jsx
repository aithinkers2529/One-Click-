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
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

export default function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Top Navbar */}
      <header className="border-b border-slate-200 bg-white/95 backdrop-blur sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-slate-900 text-white">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <span className="font-semibold text-slate-900 text-sm sm:text-base">
                One-Click Pre-Deployment Security Scanner
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {user ? (
              <Link
                to="/dashboard"
                className="btn-premium inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800"
              >
                Open Dashboard
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-4 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="btn-premium inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
                >
                  Get Started
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="bg-slate-50 bg-grid-subtle border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-16 sm:py-24 grid lg:grid-cols-2 gap-12 items-center">
          <div className="animate-fade-in-up">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-blue-200 text-blue-700 text-xs font-semibold mb-6 shadow-xs">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-600" />
              </span>
              <Terminal className="w-3.5 h-3.5" />
              <span>Scan. Secure. Deploy.</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-tight">
              Catch security weaknesses before your code goes live.
            </h1>
            <ul className="mt-5 space-y-2.5 text-sm sm:text-base text-slate-600 max-w-xl">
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
                <span>0–100 security score, Release Gate verdict &amp; PDF reports</span>
              </li>
            </ul>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                to={user ? '/scans/new' : '/register'}
                className="btn-premium inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 shadow-xs"
              >
                Start a Security Scan
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-white border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-slate-50 active:scale-[0.99] transition-all"
              >
                Sign in to Workspace
              </Link>
            </div>
          </div>

          {/* Product Preview Card */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm card-interactive animate-fade-in-up delay-150">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-5">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Pre-Deployment Check
                </div>
                <div className="text-base font-semibold text-slate-900 mt-0.5">
                  Automated Verification Pipeline
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold">
                SSRF & Zip-Slip Protected
              </span>
            </div>
            <div className="space-y-3">
              {[
                { label: 'HTTPS Availability & Redirect Enforcement', tool: 'WebsiteScanner' },
                { label: 'TLS Certificate Validity, Expiry & Protocol', tool: 'SSLScanner' },
                { label: 'HSTS, CSP, X-Frame-Options & Cookie Flags', tool: 'SecurityHeaderScanner' },
                { label: 'Hardcoded API Keys, Tokens & DB Credentials', tool: 'SecretScanner / Gitleaks' },
                { label: 'Package Vulnerabilities (npm & PyPI)', tool: 'DependencyScanner / OSV' },
              ].map((row, idx) => (
                <div
                  key={row.label}
                  className={`flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-200/70 hover:bg-white hover:border-slate-300 transition-colors animate-slide-in stagger-${idx + 1}`}
                >
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="text-sm font-medium text-slate-800">{row.label}</span>
                  </div>
                  <span className="text-xs font-mono text-slate-500 hidden sm:inline">{row.tool}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 py-16">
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
                className={`p-6 rounded-xl border border-slate-200 bg-white card-interactive animate-fade-in-up stagger-${idx + 1}`}
              >
                <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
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
        <div className="mt-14 bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs animate-fade-in-up">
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
                <tr>
                  <td className="px-6 py-3 font-medium text-slate-900">Live URL + SSL + Security Headers</td>
                  <td className="px-6 py-3">Partial (SSL only)</td>
                  <td className="px-6 py-3 text-slate-400">No</td>
                  <td className="px-6 py-3 font-semibold text-emerald-700">Yes (All 3 engines)</td>
                </tr>
                <tr>
                  <td className="px-6 py-3 font-medium text-slate-900">Source ZIP Secret &amp; CVE Scan</td>
                  <td className="px-6 py-3 text-slate-400">No</td>
                  <td className="px-6 py-3">Yes</td>
                  <td className="px-6 py-3 font-semibold text-emerald-700">Yes (Gitleaks + OSV)</td>
                </tr>
                <tr>
                  <td className="px-6 py-3 font-medium text-slate-900">SSRF &amp; Zip-Slip Self-Protection</td>
                  <td className="px-6 py-3 text-slate-400">N/A</td>
                  <td className="px-6 py-3 text-slate-400">Varies</td>
                  <td className="px-6 py-3 font-semibold text-emerald-700">Built-in &amp; Tested</td>
                </tr>
                <tr>
                  <td className="px-6 py-3 font-medium text-slate-900">Release Gate Verdict + Fix Snippets + PDF</td>
                  <td className="px-6 py-3 text-slate-400">No</td>
                  <td className="px-6 py-3 text-slate-400">No</td>
                  <td className="px-6 py-3 font-semibold text-emerald-700">Included</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 py-8 text-center text-xs text-slate-500">
        One-Click Pre-Deployment Security Scanner — Scan. Secure. Deploy. Only scan systems you are authorized to test.
      </footer>
    </div>
  );
}
