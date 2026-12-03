import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowUpRight, Download, Plus, Search, FileSpreadsheet, RotateCw } from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import StatusBadge from '../components/StatusBadge';
import { scansAPI } from '../services/api';
import { formatDate, getScoreColor, extractErrorMessage, triggerPdfDownload } from '../utils/formatters';
import { readSwrCache, writeSwrCache } from '../utils/swrCache';

export default function ScanHistoryPage() {
  const navigate = useNavigate();
  const cachedScans = readSwrCache('secscan_history_cache');
  const [scans, setScans] = useState(cachedScans || []);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [rescanningId, setRescanningId] = useState(null);
  const [loading, setLoading] = useState(!cachedScans);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await scansAPI.list();
        if (active) {
          const list = res.data.data || [];
          setScans(list);
          writeSwrCache('secscan_history_cache', list);
        }
      } catch (err) {
        if (active) setError(extractErrorMessage(err, 'Failed to load scan history.'));
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const filteredScans = useMemo(() => {
    return scans.filter((scan) => {
      const q = search.trim().toLowerCase();
      const matchesQuery =
        !q ||
        scan.project?.projectName?.toLowerCase().includes(q) ||
        (scan.project?.targetUrl || '').toLowerCase().includes(q);
      const matchesType = typeFilter === 'ALL' || scan.scanType === typeFilter;
      const matchesStatus = statusFilter === 'ALL' || scan.status === statusFilter;
      return matchesQuery && matchesType && matchesStatus;
    });
  }, [scans, search, typeFilter, statusFilter]);

  const stats = useMemo(() => {
    const scored = scans.filter((s) => typeof s.securityScore === 'number');
    const avgScore =
      scored.length > 0
        ? Math.round(scored.reduce((sum, s) => sum + s.securityScore, 0) / scored.length)
        : null;
    const completed = scans.filter((s) =>
      ['COMPLETED', 'COMPLETED_WITH_WARNINGS'].includes(s.status)
    ).length;
    const failed = scans.filter((s) => s.status === 'FAILED').length;
    return { total: scans.length, avgScore, completed, failed };
  }, [scans]);

  const exportCsv = () => {
    const headers = ['Scan ID', 'Project', 'Target URL', 'Type', 'Status', 'Score', 'Findings', 'Date'];
    const rows = filteredScans.map((s) => [
      s.id,
      `"${(s.project?.projectName || '').replace(/"/g, '""')}"`,
      `"${(s.project?.targetUrl || 'ZIP Archive').replace(/"/g, '""')}"`,
      s.scanType,
      s.status,
      s.securityScore ?? '',
      s._count?.vulnerabilities ?? 0,
      new Date(s.startedAt).toISOString(),
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'scan-history.csv');
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleRescan = async (scan) => {
    if (!scan.project?.targetUrl) return;
    setRescanningId(scan.id);
    setError('');
    try {
      const res = await scansAPI.startUrl({
        projectName: scan.project.projectName,
        targetUrl: scan.project.targetUrl,
        authorized: true,
      });
      navigate(`/scans/${res.data.data.scan.id}/progress`);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to start re-scan.'));
      setRescanningId(null);
    }
  };

  return (
    <DashboardLayout
      title="Scan History"
      subtitle="Search, filter, and audit all previous URL and source-code security scans"
      actions={
        <div className="flex items-center gap-2">
          <button
            onClick={exportCsv}
            disabled={filteredScans.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 disabled:opacity-50"
          >
            <FileSpreadsheet className="w-4 h-4 text-slate-500" />
            <span>Export CSV</span>
          </button>
          <Link
            to="/scans/new"
            className="btn-premium inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F172A] text-white text-sm font-semibold hover:bg-slate-800"
          >
            <Plus className="w-4 h-4" />
            <span>New Scan</span>
          </Link>
        </div>
      }
    >
      {error && (
        <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
          {error}
        </div>
      )}

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <div className="card-interactive animate-fade-in-up stagger-1 bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Scans</div>
          <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{stats.total}</div>
        </div>
        <div className="card-interactive animate-fade-in-up stagger-2 bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Average Score</div>
          <div className={`text-2xl font-bold mt-1 tabular-nums ${getScoreColor(stats.avgScore)}`}>
            {stats.avgScore !== null ? `${stats.avgScore}/100` : '—'}
          </div>
        </div>
        <div className="card-interactive animate-fade-in-up stagger-3 bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Completed</div>
          <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{stats.completed}</div>
        </div>
        <div className="card-interactive animate-fade-in-up stagger-4 bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Failed</div>
          <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{stats.failed}</div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 mb-5 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by project name or target URL..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white text-slate-700"
        >
          <option value="ALL">All Types</option>
          <option value="URL">URL Scans</option>
          <option value="ZIP">ZIP Scans</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white text-slate-700"
        >
          <option value="ALL">All Statuses</option>
          <option value="COMPLETED">Completed</option>
          <option value="COMPLETED_WITH_WARNINGS">Completed with Warnings</option>
          <option value="RUNNING">Running</option>
          <option value="FAILED">Failed</option>
        </select>
      </div>

      {/* History Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="px-5 py-3 font-medium">Project</th>
                <th className="px-5 py-3 font-medium">Scan Type</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">Security Score</th>
                <th className="px-5 py-3 font-medium">Findings</th>
                <th className="px-5 py-3 font-medium">Scan Date</th>
                <th className="px-5 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-slate-400">
                    Loading scan history...
                  </td>
                </tr>
              ) : filteredScans.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-slate-500">
                    No matching scans found.
                  </td>
                </tr>
              ) : (
                filteredScans.map((scan, idx) => (
                  <tr
                    key={scan.id}
                    style={{ animationDelay: `${Math.min(idx * 45, 300)}ms` }}
                    className="animate-slide-in hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="px-5 py-3.5 font-medium text-slate-900">
                      {scan.project?.projectName}
                      {scan.project?.targetUrl && (
                        <div className="text-xs text-slate-500 truncate max-w-xs">
                          {scan.project.targetUrl}
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-slate-700">{scan.scanType}</td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={scan.status} />
                    </td>
                    <td className={`px-5 py-3.5 font-semibold tabular-nums ${getScoreColor(scan.securityScore)}`}>
                      {scan.securityScore !== null && scan.securityScore !== undefined
                        ? `${scan.securityScore}/100`
                        : '—'}
                    </td>
                    <td className="px-5 py-3.5 text-slate-700 tabular-nums">
                      {scan._count?.vulnerabilities ?? 0}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">{formatDate(scan.startedAt)}</td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-3">
                        <Link
                          to={
                            ['PENDING', 'RUNNING'].includes(scan.status)
                              ? `/scans/${scan.id}/progress`
                              : `/scans/${scan.id}/results`
                          }
                          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
                        >
                          <span>Open</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </Link>
                        {['COMPLETED', 'COMPLETED_WITH_WARNINGS'].includes(scan.status) && (
                          <button
                            onClick={() => triggerPdfDownload(scansAPI, scan.id)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-slate-900"
                            title="Download PDF Report"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>PDF</span>
                          </button>
                        )}
                        {scan.scanType === 'URL' && scan.project?.targetUrl && (
                          <button
                            onClick={() => handleRescan(scan)}
                            disabled={rescanningId === scan.id}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-slate-900 disabled:opacity-50"
                            title="Re-scan this URL"
                          >
                            <RotateCw className={`w-3.5 h-3.5 ${rescanningId === scan.id ? 'animate-spin' : ''}`} />
                            <span>Re-scan</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </DashboardLayout>
  );
}
