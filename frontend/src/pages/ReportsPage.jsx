import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, Download, ArrowUpRight, Search, FileJson } from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import StatusBadge from '../components/StatusBadge';
import { scansAPI } from '../services/api';
import { formatDate, getScoreColor, extractErrorMessage, triggerPdfDownload } from '../utils/formatters';
import { readSwrCache, writeSwrCache } from '../utils/swrCache';

export default function ReportsPage() {
  const cachedReports = readSwrCache('secscan_reports_cache');
  const [scans, setScans] = useState(cachedReports || []);
  const [search, setSearch] = useState('');
  const [riskFilter, setRiskFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('newest');
  const [downloadingId, setDownloadingId] = useState(null);
  const [loading, setLoading] = useState(!cachedReports);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await scansAPI.list();
        if (active) {
          const completed = (res.data.data || []).filter((s) =>
            ['COMPLETED', 'COMPLETED_WITH_WARNINGS'].includes(s.status)
          );
          setScans(completed);
          writeSwrCache('secscan_reports_cache', completed);
        }
      } catch (err) {
        if (active) setError(extractErrorMessage(err, 'Failed to load reports.'));
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const filteredReports = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = scans.filter((s) => {
      const matchesQuery =
        !q ||
        s.project?.projectName?.toLowerCase().includes(q) ||
        (s.project?.targetUrl || '').toLowerCase().includes(q);
      const matchesRisk = riskFilter === 'ALL' || s.overallRisk === riskFilter;
      return matchesQuery && matchesRisk;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'score_asc') return (a.securityScore ?? 0) - (b.securityScore ?? 0);
      if (sortBy === 'score_desc') return (b.securityScore ?? 0) - (a.securityScore ?? 0);
      return new Date(b.startedAt) - new Date(a.startedAt);
    });
  }, [scans, search, riskFilter, sortBy]);

  const handleDownloadPdf = async (scanId) => {
    setDownloadingId(scanId);
    try {
      await triggerPdfDownload(scansAPI, scanId);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to generate PDF report.'));
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDownloadJson = async (scanId) => {
    try {
      const res = await scansAPI.get(scanId);
      const blob = new Blob([JSON.stringify(res.data.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `security-report-${scanId}.json`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to export JSON report.'));
    }
  };

  return (
    <DashboardLayout
      title="Security Assessment Reports"
      subtitle="Download PDF or JSON security assessment reports for completed scans"
    >
      {error && (
        <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
          {error}
        </div>
      )}

      {/* Search, Risk Filter & Sort Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 mb-5 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter reports by project or URL..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <select
          value={riskFilter}
          onChange={(e) => setRiskFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white text-slate-700"
        >
          <option value="ALL">All Risk Levels</option>
          <option value="CRITICAL">Critical Risk</option>
          <option value="HIGH">High Risk</option>
          <option value="MEDIUM">Medium Risk</option>
          <option value="LOW">Low Risk</option>
          <option value="MINIMAL">Minimal Risk</option>
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white text-slate-700"
        >
          <option value="newest">Newest First</option>
          <option value="score_asc">Lowest Score First</option>
          <option value="score_desc">Highest Score First</option>
        </select>
      </div>

      {loading ? (
        <div className="h-40 rounded-xl bg-white border border-slate-200 animate-pulse" />
      ) : filteredReports.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center">
          <FileText className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <div className="text-sm font-medium text-slate-900">No matching reports available</div>
          <p className="text-xs text-slate-500 mt-1">
            Complete a URL or ZIP scan to generate downloadable PDF and JSON reports.
          </p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredReports.map((scan, idx) => (
            <div
              key={scan.id}
              style={{ animationDelay: `${Math.min(idx * 55, 320)}ms` }}
              className="card-interactive animate-fade-in-up bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="font-semibold text-slate-900 truncate">{scan.project?.projectName}</div>
                  <StatusBadge status={scan.status} />
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  {scan.scanType} Scan · Risk: {scan.overallRisk || 'N/A'} ·{' '}
                  {formatDate(scan.completedAt || scan.startedAt)}
                </div>
                <div className="mt-4 flex items-baseline justify-between border-t border-slate-100 pt-3">
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-slate-500">Score</div>
                    <div className={`text-xl font-bold tabular-nums ${getScoreColor(scan.securityScore)}`}>
                      {scan.securityScore}/100
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] uppercase tracking-wider text-slate-500">Findings</div>
                    <div className="text-xl font-bold text-slate-800 tabular-nums">
                      {scan._count?.vulnerabilities ?? 0}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-5 flex items-center gap-2">
                <button
                  onClick={() => handleDownloadPdf(scan.id)}
                  disabled={downloadingId === scan.id}
                  className="btn-premium flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{downloadingId === scan.id ? 'Generating...' : 'PDF'}</span>
                </button>
                <button
                  onClick={() => handleDownloadJson(scan.id)}
                  className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  title="Export raw JSON report"
                >
                  <FileJson className="w-3.5 h-3.5" />
                  <span>JSON</span>
                </button>
                <Link
                  to={`/scans/${scan.id}/results`}
                  className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <span>View</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </DashboardLayout>
  );
}
