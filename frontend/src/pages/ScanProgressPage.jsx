import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  CheckCircle2,
  Loader2,
  XCircle,
  AlertTriangle,
  ArrowRight,
  Circle,
  Globe,
  Lock,
  Shield,
  FileArchive,
  PackageCheck,
  Gauge,
  Download,
  Wrench,
  MapPin,
} from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import StatusBadge from '../components/StatusBadge';
import SeverityBadge from '../components/SeverityBadge';
import { scansAPI } from '../services/api';
import { formatDate, getScoreColor, extractErrorMessage, triggerPdfDownload } from '../utils/formatters';

export default function ScanProgressPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [scan, setScan] = useState(null);
  const [vulnerabilities, setVulnerabilities] = useState([]);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    let timer;

    async function poll() {
      try {
        const res = await scansAPI.status(id);
        if (!active) return;
        const data = res.data.data;
        setScan(data);

        if (['PENDING', 'RUNNING'].includes(data.status)) {
          timer = setTimeout(poll, 1500);
        } else {
          // Fetch full scan with real-time findings and remediation steps
          const fullRes = await scansAPI.get(id);
          if (active) {
            setVulnerabilities(fullRes.data.data?.vulnerabilities || []);
          }
        }
      } catch (err) {
        if (active) setError(extractErrorMessage(err, 'Failed to fetch scan progress.'));
      }
    }

    poll();
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [id]);

  const isTerminal = scan && !['PENDING', 'RUNNING'].includes(scan.status);
  const logText = (scan?.logs || []).map((l) => l.message).join('\n');

  const stages =
    scan?.scanType === 'ZIP'
      ? [
          { name: 'Safe ZIP Extraction', desc: 'Magic-byte & Zip-Slip checks', icon: FileArchive, key: 'Extracted' },
          { name: 'SecretScanner', desc: 'Gitleaks / credential patterns', icon: Lock, key: 'SecretScanner' },
          { name: 'DependencyScanner', desc: 'OSV-Scanner / CVE lookup', icon: PackageCheck, key: 'DependencyScanner' },
          { name: 'RiskAnalysisEngine', desc: 'Scoring & deduplication', icon: Gauge, key: 'finished' },
        ]
      : [
          { name: 'WebsiteScanner', desc: 'HTTPS & redirect enforcement', icon: Globe, key: 'WebsiteScanner' },
          { name: 'SSLScanner', desc: 'TLS certificate & expiry', icon: Lock, key: 'SSLScanner' },
          { name: 'SecurityHeaderScanner', desc: 'HSTS, CSP, XFO & CORS', icon: Shield, key: 'SecurityHeaderScanner' },
          { name: 'RiskAnalysisEngine', desc: 'Scoring & deduplication', icon: Gauge, key: 'finished' },
        ];

  const completedStages = isTerminal
    ? stages.length
    : stages.filter((s) => logText.includes(s.key)).length;
  const progressPct = Math.round((completedStages / stages.length) * 100);

  const handleDownloadPdf = async () => {
    setDownloading(true);
    try {
      await triggerPdfDownload(scansAPI, id);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to download PDF report.'));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <DashboardLayout
      title="Real-Time Scan Report & Progress"
      subtitle={scan ? `Project: ${scan.project?.projectName}` : 'Monitoring security analysis...'}
      actions={
        isTerminal && (
          <div className="flex items-center gap-2">
            <button
              onClick={handleDownloadPdf}
              disabled={downloading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 disabled:opacity-50"
            >
              <Download className="w-4 h-4 text-slate-500" />
              <span>{downloading ? 'Generating...' : 'PDF Report'}</span>
            </button>
            <button
              onClick={() => navigate(`/scans/${scan.id}/results`)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
            >
              <span>Full Results</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )
      }
    >
      {error && (
        <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
          {error}
        </div>
      )}

      {scan && (
        <div className="space-y-6">
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            {/* Left: Animated Pipeline Stepper */}
            <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    {scan.scanType === 'URL' ? 'URL Scan Pipeline' : 'ZIP Scan Pipeline'}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">Started {formatDate(scan.startedAt)}</div>
                </div>
                <StatusBadge status={scan.status} />
              </div>

              {/* Animated Progress Bar */}
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-medium text-slate-600">Pipeline Progress</span>
                  <span className="font-semibold text-slate-900 tabular-nums">{progressPct}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-700 ease-out ${
                      scan.status === 'FAILED'
                        ? 'bg-red-500'
                        : isTerminal
                        ? 'bg-emerald-600'
                        : 'animate-shimmer'
                    }`}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>

              <div className="space-y-2.5">
                {stages.map((stage, idx) => {
                  const Icon = stage.icon;
                  const stageStarted = logText.includes(stage.key);
                  const stageDone = isTerminal || stageStarted;
                  return (
                    <div
                      key={stage.name}
                      className={`p-3 rounded-lg bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3 animate-slide-in stagger-${idx + 1}`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="p-1.5 rounded-md bg-white border border-slate-200 text-slate-700 shrink-0">
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 truncate">{stage.name}</div>
                          <div className="text-[11px] text-slate-500 truncate">{stage.desc}</div>
                        </div>
                      </div>
                      {isTerminal ? (
                        scan.status === 'FAILED' ? (
                          <XCircle className="w-4 h-4 text-red-500 shrink-0" />
                        ) : (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        )
                      ) : stageDone ? (
                        <Loader2 className="w-4 h-4 text-blue-600 animate-spin shrink-0" />
                      ) : (
                        <Circle className="w-4 h-4 text-slate-300 shrink-0" />
                      )}
                    </div>
                  );
                })}
              </div>

              {isTerminal && (
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-slate-500">Security Score</div>
                    <div className={`text-2xl font-bold tabular-nums ${getScoreColor(scan.securityScore)}`}>
                      {scan.securityScore !== null && scan.securityScore !== undefined
                        ? `${scan.securityScore}/100`
                        : '—'}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] uppercase tracking-wider text-slate-500">Findings</div>
                    <div className="text-2xl font-bold text-slate-900 tabular-nums">
                      {scan._count?.vulnerabilities ?? vulnerabilities.length}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Right: Execution Log */}
            <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 p-6">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  {scan.status === 'FAILED' ? (
                    <XCircle className="w-6 h-6 text-red-600" />
                  ) : scan.status === 'COMPLETED_WITH_WARNINGS' ? (
                    <AlertTriangle className="w-6 h-6 text-amber-500" />
                  ) : scan.status === 'COMPLETED' ? (
                    <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                  ) : (
                    <Loader2 className="w-6 h-6 text-blue-600 animate-spin" />
                  )}
                  <div>
                    <div className="font-semibold text-slate-900">
                      {scan.scanType === 'URL' ? 'Website URL Security Scan' : 'Source Code ZIP Scan'}
                    </div>
                    <div className="text-xs text-slate-500">
                      {scan.project?.targetUrl || 'Static Source Code Archive'}
                    </div>
                  </div>
                </div>
                <span className="text-xs font-mono text-slate-500">ID: {scan.id.slice(0, 8)}</span>
              </div>

              <div className="mt-5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
                  Live Execution Log
                </h3>
                <div className="bg-slate-900 rounded-lg p-4 text-xs font-mono text-slate-200 space-y-2 max-h-72 overflow-y-auto">
                  {(scan.logs || []).length === 0 ? (
                    <div className="text-slate-400">Initializing scanner pipeline...</div>
                  ) : (
                    scan.logs.map((log, idx) => (
                      <div
                        key={log.id}
                        className="flex items-start gap-2.5 animate-slide-in"
                        style={{ animationDelay: `${Math.min(idx * 45, 360)}ms` }}
                      >
                        <span className="text-slate-500 shrink-0">
                          {new Date(log.createdAt).toLocaleTimeString()}
                        </span>
                        <span
                          className={`shrink-0 font-semibold ${
                            log.status === 'FAILED'
                              ? 'text-red-400'
                              : log.status === 'WARNING' || log.status === 'COMPLETED_WITH_WARNINGS'
                              ? 'text-amber-400'
                              : log.status === 'COMPLETED'
                              ? 'text-emerald-400'
                              : 'text-blue-400'
                          }`}
                        >
                          [{log.status}]
                        </span>
                        <span className="text-slate-100">{log.message}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {isTerminal && (
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
                  <div className="text-sm text-slate-600">
                    {scan.status === 'FAILED'
                      ? 'The scan could not be completed. Review the execution log above.'
                      : `Detected ${vulnerabilities.length} issue(s) — see where each error occurred and how to fix it below.`}
                  </div>
                  <Link
                    to="/scans/new"
                    className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    New Scan
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* Real-Time Detected Issues: Where Each Error Is & How to Clear It */}
          {isTerminal && vulnerabilities.length > 0 && (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden animate-fade-in-up">
              <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Detected Issues &amp; How to Clear Them ({vulnerabilities.length})
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Point-by-point breakdown of where each weakness was found and the exact fix
                  </p>
                </div>
                <button
                  onClick={() => navigate(`/scans/${scan.id}/results`)}
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700"
                >
                  Open filterable table &amp; PR gate →
                </button>
              </div>

              <div className="divide-y divide-slate-100">
                {vulnerabilities.map((v, idx) => (
                  <div
                    key={v.id}
                    className="p-5 hover:bg-slate-50/60 transition-colors animate-slide-in"
                    style={{ animationDelay: `${Math.min(idx * 55, 330)}ms` }}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <SeverityBadge severity={v.severity} />
                        <h3 className="text-sm font-semibold text-slate-900">{v.title}</h3>
                      </div>
                      <Link
                        to={`/vulnerabilities/${v.id}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 shrink-0"
                      >
                        <span>Fix Snippet &amp; Details</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>

                    <div className="mt-3 grid md:grid-cols-2 gap-3 text-xs">
                      <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80">
                        <div className="flex items-center gap-1.5 font-semibold text-slate-700 mb-1">
                          <MapPin className="w-3.5 h-3.5 text-slate-500" />
                          <span>Where Found ({v.scannerName})</span>
                        </div>
                        <div className="font-mono text-slate-800 break-all">{v.affectedResource}</div>
                        <div className="text-slate-600 mt-1">{v.evidence}</div>
                      </div>

                      <div className="p-3 rounded-lg bg-emerald-50/60 border border-emerald-200/80">
                        <div className="flex items-center gap-1.5 font-semibold text-emerald-900 mb-1">
                          <Wrench className="w-3.5 h-3.5 text-emerald-700" />
                          <span>How to Clear This Issue</span>
                        </div>
                        <p className="text-emerald-950 leading-relaxed">{v.recommendation}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </DashboardLayout>
  );
}
