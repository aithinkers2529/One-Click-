import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import JSZip from 'jszip';
import {
  Globe,
  FileArchive,
  ShieldAlert,
  UploadCloud,
  Play,
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  CreditCard,
} from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import { scansAPI, billingAPI } from '../services/api';
import { extractErrorMessage } from '../utils/formatters';

const SKIP_DIRS = ['node_modules/', '.git/', 'dist/', 'build/', '.next/', 'coverage/', '__pycache__/', '.venv/'];
const SKIP_EXTS = [
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.pdf', '.zip', '.tar', '.gz',
  '.exe', '.dll', '.so', '.dylib', '.woff', '.woff2', '.ttf', '.eot', '.mp4', '.mp3', '.mov', '.avi',
];

async function prepareScannableZip(file) {
  // Under 3.8 MB uploads directly with no repacking
  if (file.size <= 3.8 * 1024 * 1024) {
    return file;
  }

  const srcZip = await JSZip.loadAsync(file);
  const outZip = new JSZip();
  let kept = 0;

  const entries = Object.values(srcZip.files);
  for (const entry of entries) {
    if (entry.dir) continue;
    const normalized = entry.name.replace(/\\/g, '/');
    const lower = normalized.toLowerCase();

    if (SKIP_DIRS.some((d) => lower.includes(`/${d}`) || lower.startsWith(d))) continue;
    if (SKIP_EXTS.some((ext) => lower.endsWith(ext))) continue;

    const data = await entry.async('uint8array');
    if (data.byteLength > 1024 * 1024) continue; // Skip >1MB non-source blobs

    outZip.file(normalized, data);
    kept += 1;
    if (kept >= 2000) break;
  }

  if (kept === 0) {
    throw new Error('No scannable source files or dependency manifests found inside this ZIP.');
  }

  const blob = await outZip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  return new File([blob], file.name, { type: 'application/zip' });
}

const URL_PRESETS = [
  { label: 'example.com', projectName: 'Example Demo Target', url: 'https://example.com' },
  { label: 'iana.org', projectName: 'IANA Official Site', url: 'https://www.iana.org' },
];

export default function NewScanPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialMode = searchParams.get('mode') === 'ZIP' ? 'ZIP' : 'URL';
  const [mode, setMode] = useState(initialMode);
  const [projectName, setProjectName] = useState('');
  const [targetUrl, setTargetUrl] = useState('');
  const [zipFile, setZipFile] = useState(null);
  const [authorized, setAuthorized] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [billing, setBilling] = useState(null);

  useEffect(() => {
    billingAPI.status().then((res) => setBilling(res.data.data)).catch(() => {});
  }, []);

  const applyPreset = (preset) => {
    setMode('URL');
    setProjectName(preset.projectName);
    setTargetUrl(preset.url);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!authorized) {
      setError('You must confirm that you are authorized to scan this target.');
      return;
    }

    setSubmitting(true);
    try {
      let res;
      if (mode === 'URL') {
        res = await scansAPI.startUrl({
          projectName: projectName.trim(),
          targetUrl: targetUrl.trim(),
          authorized: true,
        });
      } else {
        if (!zipFile) {
          setError('Please select a .zip source code archive.');
          setSubmitting(false);
          return;
        }
        const maxClientBytes = 100 * 1024 * 1024;
        if (zipFile.size > maxClientBytes) {
          const sizeMb = (zipFile.size / (1024 * 1024)).toFixed(2);
          setError(`ZIP file is ${sizeMb} MB, exceeding the 100 MB upload limit.`);
          setSubmitting(false);
          return;
        }
        const preparedZip = await prepareScannableZip(zipFile);
        const formData = new FormData();
        formData.append('projectName', projectName.trim());
        formData.append('authorized', 'true');
        formData.append('file', preparedZip);
        res = await scansAPI.startZip(formData);
      }

      const scanId = res.data.data.scan.id;
      navigate(`/scans/${scanId}/progress`);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to start security scan.'));
    } finally {
      setSubmitting(false);
    }
  };

  const checks =
    mode === 'URL'
      ? [
          'HTTPS availability & HTTP-to-HTTPS redirect enforcement',
          'SSL/TLS certificate trust, issuer, expiry & protocol version',
          'HSTS, Content-Security-Policy, X-Frame-Options & X-Content-Type-Options',
          'Referrer-Policy, Permissions-Policy, cookie flags & CORS checks',
        ]
      : [
          'Magic-byte verification, Zip-Slip path traversal & symlink blocking',
          'Hardcoded API keys, AWS/GitHub/Stripe tokens & database credentials',
          'Vulnerable npm & PyPI dependencies (package.json, package-lock.json, requirements.txt)',
          'Zero code execution & automatic temporary file cleanup',
        ];

  return (
    <DashboardLayout
      title="New Security Scan"
      subtitle="Run an automated pre-deployment check on an authorized URL or source-code ZIP"
    >
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left: Scan Configuration Form */}
        <div className="lg:col-span-8 space-y-5">
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                setMode('URL');
                setError('');
              }}
              className={`card-interactive p-4 rounded-xl border text-left transition-all flex items-start gap-3 bg-white ${
                mode === 'URL'
                  ? 'border-blue-600 ring-2 ring-blue-100'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div
                className={`p-2 rounded-lg ${
                  mode === 'URL' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                <Globe className="w-5 h-5" />
              </div>
              <div>
                <div className="font-semibold text-sm text-slate-900">Website URL Scan</div>
                <div className="text-xs text-slate-500 mt-0.5">
                  HTTPS, SSL/TLS certificate, redirects &amp; HTTP security headers
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setMode('ZIP');
                setError('');
              }}
              className={`card-interactive p-4 rounded-xl border text-left transition-all flex items-start gap-3 bg-white ${
                mode === 'ZIP'
                  ? 'border-blue-600 ring-2 ring-blue-100'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div
                className={`p-2 rounded-lg ${
                  mode === 'ZIP' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                <FileArchive className="w-5 h-5" />
              </div>
              <div>
                <div className="font-semibold text-sm text-slate-900">Source Code ZIP Scan</div>
                <div className="text-xs text-slate-500 mt-0.5">
                  Hardcoded secrets, credentials &amp; dependency CVEs (static only)
                </div>
              </div>
            </button>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-6">
            {billing && billing.plan === 'FREE' && billing.scansRemaining === 0 && (
              <div className="mb-5 p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs sm:text-sm text-amber-900">
                  <strong>Free Limit Reached (2/2 scans used).</strong> Upgrade to Pro to run more scans.
                </div>
                <Link
                  to="/upgrade"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>Upgrade &amp; Pay</span>
                </Link>
              </div>
            )}
            {billing && billing.plan === 'FREE' && billing.scansRemaining > 0 && (
              <div className="mb-4 px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-center justify-between">
                <span>
                  Free Plan: <strong>{billing.scansRemaining}</strong> of {billing.freeScanLimit} free scans remaining
                </span>
                <Link to="/upgrade" className="font-semibold text-blue-600 hover:underline">
                  Upgrade to Pro
                </Link>
              </div>
            )}
            {error && (
              <div className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm flex items-start gap-2">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              {mode === 'URL' && (
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <span className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                    Quick test targets:
                  </span>
                  <div className="flex items-center gap-2">
                    {URL_PRESETS.map((preset) => (
                      <button
                        key={preset.url}
                        type="button"
                        onClick={() => applyPreset(preset)}
                        className="px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700 transition-colors"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Project Name</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  placeholder="e.g. Acme Checkout Service"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {mode === 'URL' ? (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">
                    Authorized Target URL
                  </label>
                  <input
                    type="url"
                    required
                    value={targetUrl}
                    onChange={(e) => setTargetUrl(e.target.value)}
                    placeholder="https://example.com"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <p className="mt-1.5 text-xs text-slate-500">
                    Private IPs, localhost, and cloud metadata endpoints are blocked by SSRF protection.
                  </p>
                </div>
              ) : (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">
                    Source Code Archive (.zip, max 100 MB)
                  </label>
                  <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-xl p-6 cursor-pointer hover:border-blue-400 hover:bg-slate-50/60 transition-colors">
                    <UploadCloud className="w-8 h-8 text-slate-400 mb-2" />
                    <span className="text-sm font-medium text-slate-700">
                      {zipFile ? zipFile.name : 'Click to choose a .zip archive'}
                    </span>
                    <span className="text-xs text-slate-500 mt-1">
                      {zipFile
                        ? `${(zipFile.size / (1024 * 1024)).toFixed(2)} MB`
                        : 'Supports package.json, package-lock.json, requirements.txt, and source files'}
                    </span>
                    <input
                      type="file"
                      accept=".zip,application/zip"
                      className="hidden"
                      onChange={(e) => setZipFile(e.target.files?.[0] || null)}
                    />
                  </label>
                </div>
              )}

              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 flex items-start gap-3">
                <input
                  id="auth-confirm"
                  type="checkbox"
                  checked={authorized}
                  onChange={(e) => setAuthorized(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <label htmlFor="auth-confirm" className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                  <span className="font-semibold text-slate-900 flex items-center gap-1.5 mb-0.5">
                    <ShieldAlert className="w-4 h-4 text-blue-600" />
                    Authorization Confirmation
                  </span>
                  I confirm that I own or have explicit written authorization to perform automated security
                  scanning on this {mode === 'URL' ? 'website URL' : 'source code archive'}.
                </label>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn-premium w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-50 transition-colors"
              >
                <Play className="w-4 h-4" />
                <span>{submitting ? 'Starting Security Scan...' : 'Start One-Click Security Scan'}</span>
              </button>
            </form>
          </div>
        </div>

        {/* Right: Pre-Scan Checklist & Safety Guardrails */}
        <div className="lg:col-span-4 space-y-5">
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h2 className="text-sm font-semibold text-slate-900 mb-3">
              What This {mode === 'URL' ? 'URL' : 'ZIP'} Scan Checks
            </h2>
            <ul className="space-y-2.5">
              {checks.map((item) => (
                <li key={item} className="flex items-start gap-2 text-xs text-slate-600 leading-relaxed">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-3">
              <ShieldCheck className="w-4 h-4 text-blue-600" />
              <span>Scoring &amp; Safety Guardrails</span>
            </div>
            <ul className="space-y-2 text-xs text-slate-600">
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-600 shrink-0" />
                <span>Base score starts at <strong>100</strong></span>
              </li>
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-600 shrink-0" />
                <span>Deductions: Critical (-25), High (-15), Med (-8), Low (-3)</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-600 shrink-0" />
                <span>Uploaded source code is never executed</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-600 shrink-0" />
                <span>Temporary ZIP files are auto-deleted after scan</span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
