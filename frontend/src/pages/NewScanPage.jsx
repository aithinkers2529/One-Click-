import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Globe, FileArchive, ShieldAlert, UploadCloud, Play, AlertCircle } from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import { scansAPI } from '../services/api';
import { extractErrorMessage } from '../utils/formatters';

export default function NewScanPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialMode = searchParams.get('mode') === 'ZIP' ? 'ZIP' : 'URL';
  const [mode, setMode] = useState(initialMode); // 'URL' | 'ZIP'
  const [projectName, setProjectName] = useState('');
  const [targetUrl, setTargetUrl] = useState('');
  const [zipFile, setZipFile] = useState(null);
  const [authorized, setAuthorized] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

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
        const formData = new FormData();
        formData.append('projectName', projectName.trim());
        formData.append('authorized', 'true');
        formData.append('file', zipFile);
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

  return (
    <DashboardLayout
      title="New Security Scan"
      subtitle="Run an automated pre-deployment check on an authorized URL or source-code ZIP"
    >
      <div className="max-w-3xl mx-auto">
        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-3 mb-6">
          <button
            type="button"
            onClick={() => {
              setMode('URL');
              setError('');
            }}
            className={`p-4 rounded-xl border text-left transition-all flex items-start gap-3 ${
              mode === 'URL'
                ? 'bg-white border-blue-600 ring-2 ring-blue-100'
                : 'bg-white border-slate-200 hover:border-slate-300'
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
                HTTPS, SSL/TLS certificate, redirects & HTTP security headers
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setMode('ZIP');
              setError('');
            }}
            className={`p-4 rounded-xl border text-left transition-all flex items-start gap-3 ${
              mode === 'ZIP'
                ? 'bg-white border-blue-600 ring-2 ring-blue-100'
                : 'bg-white border-slate-200 hover:border-slate-300'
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
                Hardcoded secrets, credentials & dependency CVEs (static only)
              </div>
            </div>
          </button>
        </div>

        {/* Form Card */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 sm:p-8">
          {error && (
            <div className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm flex items-start gap-2">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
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
                  Source Code Archive (.zip, max 25 MB)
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
                <p className="mt-1.5 text-xs text-slate-500">
                  Uploaded code is never executed. Archives are extracted safely and deleted immediately after scanning.
                </p>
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
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-50 transition-colors"
            >
              <Play className="w-4 h-4" />
              <span>{submitting ? 'Starting Security Scan...' : 'Start One-Click Security Scan'}</span>
            </button>
          </form>
        </div>
      </div>
    </DashboardLayout>
  );
}
