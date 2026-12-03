import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FolderKanban,
  Activity,
  ShieldCheck,
  AlertOctagon,
  Plus,
  ArrowUpRight,
  Globe,
  FileArchive,
  Lock,
  Shield,
  PackageCheck,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  Cell,
} from 'recharts';
import DashboardLayout from '../layouts/DashboardLayout';
import StatusBadge from '../components/StatusBadge';
import { dashboardAPI } from '../services/api';
import { formatDate, getScoreColor, extractErrorMessage } from '../utils/formatters';

export default function DashboardPage() {
  const [summary, setSummary] = useState(null);
  const [activity, setActivity] = useState({ recentScans: [], scoreHistory: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [sumRes, actRes] = await Promise.all([dashboardAPI.summary(), dashboardAPI.activity()]);
        if (!active) return;
        setSummary(sumRes.data.data);
        setActivity(actRes.data.data);
      } catch (err) {
        if (active) setError(extractErrorMessage(err, 'Failed to load dashboard data.'));
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const severityChartData = summary
    ? [
        { name: 'Critical', count: summary.severityCounts.CRITICAL, color: '#DC2626' },
        { name: 'High', count: summary.severityCounts.HIGH, color: '#EA580C' },
        { name: 'Medium', count: summary.severityCounts.MEDIUM, color: '#D97706' },
        { name: 'Low', count: summary.severityCounts.LOW, color: '#2563EB' },
      ]
    : [];

  const scoreChartData = (activity.scoreHistory || []).map((item, idx) => ({
    label: item.project?.projectName?.slice(0, 12) || `Scan ${idx + 1}`,
    score: item.securityScore,
  }));

  const latestScore = summary?.latestSecurityScore;
  const criticalHighCount =
    (summary?.severityCounts?.CRITICAL ?? 0) + (summary?.severityCounts?.HIGH ?? 0);

  return (
    <DashboardLayout
      title="Security Overview"
      subtitle="Real-time pre-deployment posture across your projects and scans"
      actions={
        <Link
          to="/scans/new"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 shadow-xs transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Quick Scan</span>
        </Link>
      }
    >
      {error && (
        <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 rounded-xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Top KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Total Projects
                </span>
                <div className="p-2 rounded-lg bg-slate-100 text-slate-600">
                  <FolderKanban className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3 text-3xl font-bold text-slate-900 tracking-tight">
                {summary?.totalProjects ?? 0}
              </div>
              <div className="mt-1 text-xs text-slate-500">Monitored targets &amp; repositories</div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Total Scans
                </span>
                <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
                  <Activity className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3 text-3xl font-bold text-slate-900 tracking-tight">
                {summary?.totalScans ?? 0}
              </div>
              <div className="mt-1 text-xs text-slate-500">URL &amp; source-code assessments</div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Latest Security Score
                </span>
                <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600">
                  <ShieldCheck className="w-4 h-4" />
                </div>
              </div>
              <div className={`mt-3 text-3xl font-bold tracking-tight ${getScoreColor(latestScore)}`}>
                {latestScore !== null && latestScore !== undefined ? `${latestScore}/100` : '—'}
              </div>
              <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    latestScore >= 80
                      ? 'bg-emerald-500'
                      : latestScore >= 55
                      ? 'bg-amber-500'
                      : latestScore !== null && latestScore !== undefined
                      ? 'bg-red-500'
                      : 'bg-slate-200'
                  }`}
                  style={{ width: `${latestScore ?? 0}%` }}
                />
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Critical &amp; High Issues
                </span>
                <div className="p-2 rounded-lg bg-red-50 text-red-600">
                  <AlertOctagon className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3 text-3xl font-bold text-slate-900 tracking-tight">
                {criticalHighCount}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {summary?.severityCounts?.CRITICAL ?? 0} Crit · {summary?.severityCounts?.HIGH ?? 0} High ·{' '}
                {summary?.severityCounts?.MEDIUM ?? 0} Med · {summary?.severityCounts?.LOW ?? 0} Low
              </div>
            </div>
          </div>

          {/* Quick-Start Banner when no scans exist yet */}
          {summary?.totalScans === 0 && (
            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
              <div className="max-w-2xl">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200 mb-2">
                  Ready for First Assessment
                </span>
                <h2 className="text-base font-semibold text-slate-900">
                  Run your first pre-deployment security scan
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  Inspect an authorized website URL for TLS &amp; security headers, or upload a source-code
                  ZIP archive to detect hardcoded secrets and vulnerable dependencies.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <Link
                  to="/scans/new"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors"
                >
                  <Globe className="w-4 h-4" />
                  <span>Scan Website URL</span>
                </Link>
                <Link
                  to="/scans/new?mode=ZIP"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 transition-colors"
                >
                  <FileArchive className="w-4 h-4" />
                  <span>Upload Source ZIP</span>
                </Link>
              </div>
            </div>
          )}

          {/* Charts Row */}
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold text-slate-900">Security Score Trend</h2>
                <span className="text-xs text-slate-400">0–100 scale</span>
              </div>
              {scoreChartData.length === 0 ? (
                <div className="h-56 rounded-lg bg-slate-50/70 border border-dashed border-slate-200 flex flex-col items-center justify-center text-center px-4">
                  <ShieldCheck className="w-7 h-7 text-slate-300 mb-2" />
                  <p className="text-sm font-medium text-slate-600">No score history yet</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Completed scans will plot your security score over time.
                  </p>
                </div>
              ) : (
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={scoreChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748B' }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748B' }} />
                      <Tooltip />
                      <Area
                        type="monotone"
                        dataKey="score"
                        stroke="#2563EB"
                        fill="#DBEAFE"
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold text-slate-900">Vulnerability Distribution</h2>
                <span className="text-xs text-slate-400">By severity</span>
              </div>
              {summary?.totalScans === 0 ? (
                <div className="h-56 rounded-lg bg-slate-50/70 border border-dashed border-slate-200 flex flex-col items-center justify-center text-center px-4">
                  <AlertOctagon className="w-7 h-7 text-slate-300 mb-2" />
                  <p className="text-sm font-medium text-slate-600">No findings recorded</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Severity breakdown appears automatically after your first scan.
                  </p>
                </div>
              ) : (
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={severityChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748B' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748B' }} />
                      <Tooltip />
                      <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                        {severityChartData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          {/* Active Scanner Modules Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { icon: Globe, name: 'URL & Redirects', detail: 'WebsiteScanner' },
              { icon: Lock, name: 'SSL / TLS Certs', detail: 'SSLScanner' },
              { icon: Shield, name: 'Security Headers', detail: 'HeaderScanner' },
              { icon: PackageCheck, name: 'Secrets & CVEs', detail: 'Gitleaks / OSV' },
            ].map((mod) => {
              const Icon = mod.icon;
              return (
                <div
                  key={mod.name}
                  className="bg-white rounded-xl border border-slate-200 px-4 py-3.5 flex items-center gap-3"
                >
                  <div className="p-2 rounded-lg bg-slate-100 text-slate-700 shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 truncate">{mod.name}</div>
                    <div className="text-[11px] text-slate-500 truncate">{mod.detail}</div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Recent Scans Table */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">Recent Scan Activity</h2>
              <Link to="/scans/history" className="text-xs font-semibold text-blue-600 hover:text-blue-700">
                View all history
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3 font-medium">Project</th>
                    <th className="px-5 py-3 font-medium">Type</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 font-medium">Score</th>
                    <th className="px-5 py-3 font-medium">Findings</th>
                    <th className="px-5 py-3 font-medium">Date</th>
                    <th className="px-5 py-3 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activity.recentScans.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-5 py-10 text-center text-slate-500">
                        No scans yet. Click &ldquo;Quick Scan&rdquo; to analyze your first URL or ZIP archive.
                      </td>
                    </tr>
                  ) : (
                    activity.recentScans.map((scan) => (
                      <tr key={scan.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5 font-medium text-slate-900">
                          {scan.project?.projectName}
                          {scan.project?.targetUrl && (
                            <div className="text-xs text-slate-400 truncate max-w-xs">
                              {scan.project.targetUrl}
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">{scan.scanType}</td>
                        <td className="px-5 py-3.5">
                          <StatusBadge status={scan.status} />
                        </td>
                        <td className={`px-5 py-3.5 font-semibold ${getScoreColor(scan.securityScore)}`}>
                          {scan.securityScore !== null && scan.securityScore !== undefined
                            ? `${scan.securityScore}/100`
                            : '—'}
                        </td>
                        <td className="px-5 py-3.5 text-slate-700">{scan._count?.vulnerabilities ?? 0}</td>
                        <td className="px-5 py-3.5 text-slate-500 text-xs">{formatDate(scan.startedAt)}</td>
                        <td className="px-5 py-3.5 text-right">
                          <Link
                            to={
                              ['PENDING', 'RUNNING'].includes(scan.status)
                                ? `/scans/${scan.id}/progress`
                                : `/scans/${scan.id}/results`
                            }
                            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
                          >
                            <span>Inspect</span>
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
      )}
    </DashboardLayout>
  );
}
