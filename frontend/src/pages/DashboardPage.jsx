import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FolderKanban,
  Activity,
  ShieldCheck,
  AlertOctagon,
  Plus,
  ArrowUpRight,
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

  return (
    <DashboardLayout
      title="Security Overview"
      subtitle="Real-time pre-deployment posture across your projects and scans"
      actions={
        <Link
          to="/scans/new"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors"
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          {/* Top KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <div className="flex items-center justify-between text-slate-500 text-xs font-medium uppercase tracking-wider">
                <span>Total Projects</span>
                <FolderKanban className="w-4 h-4 text-slate-400" />
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900">{summary?.totalProjects ?? 0}</div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <div className="flex items-center justify-between text-slate-500 text-xs font-medium uppercase tracking-wider">
                <span>Total Scans</span>
                <Activity className="w-4 h-4 text-slate-400" />
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900">{summary?.totalScans ?? 0}</div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <div className="flex items-center justify-between text-slate-500 text-xs font-medium uppercase tracking-wider">
                <span>Latest Security Score</span>
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
              </div>
              <div className={`mt-2 text-2xl font-bold ${getScoreColor(summary?.latestSecurityScore)}`}>
                {summary?.latestSecurityScore !== null && summary?.latestSecurityScore !== undefined
                  ? `${summary.latestSecurityScore}/100`
                  : '—'}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <div className="flex items-center justify-between text-slate-500 text-xs font-medium uppercase tracking-wider">
                <span>Critical & High Issues</span>
                <AlertOctagon className="w-4 h-4 text-red-500" />
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900">
                {(summary?.severityCounts?.CRITICAL ?? 0) + (summary?.severityCounts?.HIGH ?? 0)}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {summary?.severityCounts?.CRITICAL ?? 0} Critical · {summary?.severityCounts?.HIGH ?? 0} High ·{' '}
                {summary?.severityCounts?.MEDIUM ?? 0} Med · {summary?.severityCounts?.LOW ?? 0} Low
              </div>
            </div>
          </div>

          {/* Charts Row */}
          <div className="grid lg:grid-cols-2 gap-6 mb-6">
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <h2 className="text-sm font-semibold text-slate-900 mb-4">Security Score Trend</h2>
              {scoreChartData.length === 0 ? (
                <div className="h-56 flex items-center justify-center text-sm text-slate-400">
                  Run your first scan to see score trends.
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

            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <h2 className="text-sm font-semibold text-slate-900 mb-4">Vulnerability Distribution</h2>
              {summary?.totalScans === 0 ? (
                <div className="h-56 flex items-center justify-center text-sm text-slate-400">
                  No vulnerability data recorded yet.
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

          {/* Recent Scans Table */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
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
                      <td colSpan={7} className="px-5 py-8 text-center text-slate-500">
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
        </>
      )}
    </DashboardLayout>
  );
}
