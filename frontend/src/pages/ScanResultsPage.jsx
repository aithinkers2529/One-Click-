import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Download,
  Info,
  ArrowUpRight,
  ShieldAlert,
  Search,
  FileJson,
  ShieldCheck,
  XCircle,
  AlertTriangle,
  Copy,
  Check,
} from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import SeverityBadge from '../components/SeverityBadge';
import StatusBadge from '../components/StatusBadge';
import { scansAPI } from '../services/api';
import { formatDate, getScoreColor, extractErrorMessage, triggerPdfDownload } from '../utils/formatters';

const FILTERS = ['ALL', 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];

export default function ScanResultsPage() {
  const { id } = useParams();
  const [scan, setScan] = useState(null);
  const [filter, setFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [copiedGate, setCopiedGate] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await scansAPI.get(id);
        if (active) setScan(res.data.data);
      } catch (err) {
        if (active) setError(extractErrorMessage(err, 'Unable to load scan results.'));
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id]);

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

  const handleDownloadJson = () => {
    if (!scan) return;
    const blob = new Blob([JSON.stringify(scan, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `scan-results-${id}.json`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const filteredVulns = (scan?.vulnerabilities || []).filter((v) => {
    const matchesSeverity = filter === 'ALL' ? true : v.severity === filter;
    const q = search.trim().toLowerCase();
    const matchesQuery =
      !q ||
      v.title?.toLowerCase().includes(q) ||
      v.category?.toLowerCase().includes(q) ||
      v.affectedResource?.toLowerCase().includes(q);
    return matchesSeverity && matchesQuery;
  });

  const getReleaseVerdict = () => {
    if (!scan) return null;
    const crit = scan.severityCounts?.CRITICAL ?? 0;
    const high = scan.severityCounts?.HIGH ?? 0;
    const score = scan.securityScore ?? 0;

    if (crit > 0 || score < 50) {
      return {
        label: 'BLOCK DEPLOYMENT',
        desc: `${crit} Critical issue(s) or score below 50. Resolve critical findings before releasing.`,
        cls: 'bg-red-50 border-red-200 text-red-800',
        Icon: XCircle,
      };
    }
    if (high > 0 || score < 80) {
      return {
        label: 'DEPLOY WITH CAUTION',
        desc: `${high} High issue(s) or score below 80. Review and schedule remediation.`,
        cls: 'bg-amber-50 border-amber-200 text-amber-800',
        Icon: AlertTriangle,
      };
    }
    return {
      label: 'READY TO DEPLOY',
      desc: 'No Critical or High issues detected by automated pre-deployment checks.',
      cls: 'bg-emerald-50 border-emerald-200 text-emerald-800',
      Icon: ShieldCheck,
    };
  };

  const verdict = getReleaseVerdict();

  const handleCopyGate = () => {
    if (!scan || !verdict) return;
    const summary = `### Pre-Deployment Security Gate: ${verdict.label}\n- Project: ${scan.project?.projectName}\n- Score: ${scan.securityScore}/100 (${scan.overallRisk} Risk)\n- Findings: ${scan.severityCounts?.CRITICAL ?? 0} Critical, ${scan.severityCounts?.HIGH ?? 0} High, ${scan.severityCounts?.MEDIUM ?? 0} Medium, ${scan.severityCounts?.LOW ?? 0} Low`;
    navigator.clipboard.writeText(summary);
    setCopiedGate(true);
    setTimeout(() => setCopiedGate(false), 1800);
  };

  return (
    <DashboardLayout
      title={scan ? `Results: ${scan.project?.projectName}` : 'Scan Results'}
      subtitle={scan ? `Scan ID: ${scan.id} · ${formatDate(scan.startedAt)}` : 'Loading assessment...'}
      actions={
        scan && (
          <div className="flex items-center gap-2">
            <button
              onClick={handleDownloadJson}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50"
            >
              <FileJson className="w-4 h-4 text-slate-500" />
              <span>Export JSON</span>
            </button>
            <button
              onClick={handleDownloadPdf}
              disabled={downloading}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              <span>{downloading ? 'Generating PDF...' : 'Download PDF Report'}</span>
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

      {loading ? (
        <div className="h-48 rounded-xl bg-white border border-slate-200 animate-pulse" />
      ) : (
        scan && (
          <div className="space-y-6">
            {/* Release Readiness Gate Banner */}
            {verdict && (
              <div
                className={`rounded-xl border p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 animate-scale-in ${verdict.cls}`}
              >
                <div className="flex items-start gap-3">
                  <verdict.Icon className="w-5 h-5 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider">
                      Pre-Deployment Gate: {verdict.label}
                    </div>
                    <p className="text-xs sm:text-sm mt-0.5 opacity-90">{verdict.desc}</p>
                  </div>
                </div>
                <button
                  onClick={handleCopyGate}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/90 border border-current/20 text-xs font-semibold hover:bg-white transition-colors"
                >
                  {copiedGate ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedGate ? 'Copied PR Summary' : 'Copy PR Gate Summary'}</span>
                </button>
              </div>
            )}

            {/* Summary Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
              <div className="col-span-2 lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 flex items-center justify-between card-interactive animate-fade-in-up">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Security Score
                  </div>
                  <div className={`text-3xl font-bold mt-1 ${getScoreColor(scan.securityScore)}`}>
                    {scan.securityScore !== null && scan.securityScore !== undefined
                      ? `${scan.securityScore}/100`
                      : '—'}
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <StatusBadge status={scan.status} />
                    {scan.overallRisk && (
                      <span className="text-xs font-semibold text-slate-600">
                        Risk: {scan.overallRisk}
                      </span>
                    )}
                  </div>
                </div>
                <ShieldAlert className="w-10 h-10 text-slate-200" />
              </div>

              {[
                { label: 'Critical', count: scan.severityCounts?.CRITICAL ?? 0, color: 'text-red-600' },
                { label: 'High', count: scan.severityCounts?.HIGH ?? 0, color: 'text-orange-600' },
                { label: 'Medium', count: scan.severityCounts?.MEDIUM ?? 0, color: 'text-amber-600' },
                { label: 'Low', count: scan.severityCounts?.LOW ?? 0, color: 'text-blue-600' },
              ].map((box, idx) => (
                <div
                  key={box.label}
                  className={`bg-white rounded-xl border border-slate-200 p-5 card-interactive animate-fade-in-up stagger-${idx + 1}`}
                >
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    {box.label}
                  </div>
                  <div className={`text-2xl font-bold mt-2 ${box.color}`}>{box.count}</div>
                </div>
              ))}
            </div>

            {/* Scoring Limitations Banner */}
            <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 text-xs sm:text-sm text-slate-700 flex items-start gap-3">
              <Info className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
              <div>
                <div className="font-semibold text-slate-900 mb-1">Scoring Scope &amp; Limitations</div>
                <ul className="space-y-1 text-xs text-slate-700 list-disc list-inside">
                  {(scan.scoringLimitations || [
                    'Automated pre-deployment checks only; not proof of complete security.',
                  ]).map((lim) => (
                    <li key={lim}>{lim}</li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Filter Tabs & Table */}
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {FILTERS.map((f) => (
                    <button
                      key={f}
                      onClick={() => setFilter(f)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        filter === f
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {f === 'ALL' ? `All (${scan.vulnerabilities?.length ?? 0})` : f}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search findings..."
                      className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div className="text-xs text-slate-500">
                    Showing {filteredVulns.length} finding(s)
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider border-b border-slate-200">
                    <tr>
                      <th className="px-5 py-3 font-medium">Severity</th>
                      <th className="px-5 py-3 font-medium">Finding</th>
                      <th className="px-5 py-3 font-medium">Category</th>
                      <th className="px-5 py-3 font-medium">Affected Resource</th>
                      <th className="px-5 py-3 font-medium">Scanner</th>
                      <th className="px-5 py-3 font-medium text-right">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredVulns.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-5 py-10 text-center text-slate-500">
                          No vulnerabilities match this filter.
                        </td>
                      </tr>
                    ) : (
                      filteredVulns.map((v) => (
                        <tr key={v.id} className="hover:bg-slate-50/70">
                          <td className="px-5 py-3.5">
                            <SeverityBadge severity={v.severity} />
                          </td>
                          <td className="px-5 py-3.5 font-medium text-slate-900 max-w-xs">
                            {v.title}
                          </td>
                          <td className="px-5 py-3.5 text-slate-600">{v.category}</td>
                          <td className="px-5 py-3.5 text-xs font-mono text-slate-600 max-w-xs truncate">
                            {v.affectedResource}
                          </td>
                          <td className="px-5 py-3.5 text-xs text-slate-500">{v.scannerName}</td>
                          <td className="px-5 py-3.5 text-right">
                            <Link
                              to={`/vulnerabilities/${v.id}`}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
                            >
                              <span>View Details</span>
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </Link>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )
      )}
    </DashboardLayout>
  );
}
