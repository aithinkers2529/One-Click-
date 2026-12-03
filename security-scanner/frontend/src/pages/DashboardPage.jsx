import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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
  Play,
  AlertCircle,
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
import { dashboardAPI, scansAPI } from '../services/api';
import { formatDate, getScoreColor, extractErrorMessage } from '../utils/formatters';

function ScoreRadialRing({ score }) {
  const hasScore = score !== null && score !== undefined;
  const pct = hasScore ? Math.max(0, Math.min(100, score)) : 0;
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (pct / 100) * circumference;

  const strokeColor = !hasScore
    ? '#CBD5E1'
    : pct >= 80
    ? '#16A34A'
    : pct >= 55
    ? '#D97706'
    : '#DC2626';

  return (
    <div className="relative w-28 h-28 flex items-center justify-center shrink-0">
      <svg className="w-28 h-28 -rotate-90" viewBox="0 0 100 100">
        <circle cx="50" cy="50" r={radius} fill="none" stroke="#E2E8F0" strokeWidth="8" />
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          className="transition-all duration-700"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={`text-2xl font-bold tabular-nums ${getScoreColor(score)}`}>
          {hasScore ? score : '—'}
        </span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          / 100
        </span>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const [summary, setSummary] = useState(null);
  const [activity, setActivity] = useState({ recentScans: [], scoreHistory: [] });
  const [chartTab, setChartTab] = useState('trend'); // 'trend' | 'severity'
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Inline 1-Click Quick URL Scan state
  const [quickUrl, setQuickUrl] = useState('');
  const [quickAuth, setQuickAuth] = useState(false);
  const [quickSubmitting, setQuickSubmitting] = useState(false);
  const [quickError, setQuickError] = useState('');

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

  const handleQuickScan = async (e) => {
    e.preventDefault();
    setQuickError('');
    if (!quickAuth) {
      setQuickError('Confirm target authorization before scanning.');
      return;
    }
    setQuickSubmitting(true);
    try {
      const parsed = new URL(quickUrl.trim());
      const res = await scansAPI.startUrl({
        projectName: parsed.hostname,
        targetUrl: quickUrl.trim(),
        authorized: true,
      });
      navigate(`/scans/${res.data.data.scan.id}/progress`);
    } catch (err) {
      setQuickError(extractErrorMessage(err, 'Enter a valid http:// or https:// URL.'));
    } finally {
      setQuickSubmitting(false);
    }
  };

  const severityCounts = summary?.severityCounts || {
    CRITICAL: 0,
    HIGH: 0,
    MEDIUM: 0,
    LOW: 0,
  };
  const totalIssues =
    severityCounts.CRITICAL + severityCounts.HIGH + severityCounts.MEDIUM + severityCounts.LOW;

  const severityChartData = [
    { name: 'Critical', count: severityCounts.CRITICAL, color: '#DC2626' },
    { name: 'High', count: severityCounts.HIGH, color: '#EA580C' },
    { name: 'Medium', count: severityCounts.MEDIUM, color: '#D97706' },
    { name: 'Low', count: severityCounts.LOW, color: '#2563EB' },
  ];

  const scoreChartData = (activity.scoreHistory || []).map((item, idx) => ({
    label: item.project?.projectName?.slice(0, 12) || `Scan ${idx + 1}`,
    score: item.securityScore,
  }));

  const latestScore = summary?.latestSecurityScore;
  const criticalHighCount = severityCounts.CRITICAL + severityCounts.HIGH;

  return (
    <DashboardLayout
      title="Security Posture Command Center"
      subtitle="Pre-deployment vulnerability analysis, SSL/TLS posture, and secret scanning"
      actions={
        <div className="flex items-center gap-2">
          <Link
            to="/scans/new?mode=ZIP"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 transition-colors"
          >
            <FileArchive className="w-4 h-4" />
            <span className="hidden sm:inline">Upload ZIP</span>
          </Link>
          <Link
            to="/scans/new"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 shadow-xs transition-colors"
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

      {loading ? (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 h-60 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          <div className="lg:col-span-7 h-60 rounded-2xl bg-white border border-slate-200 animate-pulse" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* HERO BENTO ROW */}
          <div className="grid lg:grid-cols-12 gap-6">
            {/* Left: Security Score Gauge + 1-Click Quick URL Scan */}
            <div className="lg:col-span-5 bg-[#0F172A] text-white rounded-2xl p-6 flex flex-col justify-between shadow-sm">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-500/20 text-blue-300 border border-blue-400/30">
                    Latest Security Score
                  </span>
                  <h2 className="text-lg font-semibold mt-2">
                    {latestScore !== null && latestScore !== undefined
                      ? summary?.latestScan?.project?.projectName || 'Latest Assessment'
                      : 'Ready for First Scan'}
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">
                    {latestScore !== null && latestScore !== undefined
                      ? `Overall Risk: ${summary?.latestScan?.overallRisk || 'N/A'}`
                      : 'Launch an authorized URL scan in one click below.'}
                  </p>
                </div>
                <ScoreRadialRing score={latestScore} />
              </div>

              {/* Inline 1-Click URL Scan Bar */}
              <form onSubmit={handleQuickScan} className="mt-6 pt-5 border-t border-slate-800 space-y-2.5">
                {quickError && (
                  <div className="text-xs text-red-300 flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{quickError}</span>
                  </div>
                )}
                <div className="flex gap-2">
                  <input
                    type="url"
                    required
                    value={quickUrl}
                    onChange={(e) => setQuickUrl(e.target.value)}
                    placeholder="https://your-authorized-site.com"
                    className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button
                    type="submit"
                    disabled={quickSubmitting}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold disabled:opacity-50 transition-colors shrink-0"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>{quickSubmitting ? 'Starting...' : 'Scan'}</span>
                  </button>
                </div>
                <label className="flex items-center gap-2 text-[11px] text-slate-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={quickAuth}
                    onChange={(e) => setQuickAuth(e.target.checked)}
                    className="rounded border-slate-600 bg-slate-800 text-blue-600"
                  />
                  <span>I am authorized to scan this URL</span>
                </label>
              </form>
            </div>

            {/* Right: 2x2 Bento KPIs + Severity Heat Strip */}
            <div className="lg:col-span-7 flex flex-col justify-between gap-4">
              <div className="grid grid-cols-2 gap-4 flex-1">
                <div className="bg-white rounded-2xl border border-slate-200 border-t-2 border-t-slate-900 p-5 flex flex-col justify-between">
                  <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <span>Projects</span>
                    <FolderKanban className="w-4 h-4 text-slate-400" />
                  </div>
                  <div className="text-3xl font-bold text-slate-900 tabular-nums mt-2">
                    {summary?.totalProjects ?? 0}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">Tracked applications</div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-2 border-t-blue-600 p-5 flex flex-col justify-between">
                  <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <span>Total Scans</span>
                    <Activity className="w-4 h-4 text-blue-600" />
                  </div>
                  <div className="text-3xl font-bold text-slate-900 tabular-nums mt-2">
                    {summary?.totalScans ?? 0}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">URL &amp; ZIP assessments</div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-2 border-t-red-600 p-5 flex flex-col justify-between">
                  <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <span>Critical &amp; High</span>
                    <AlertOctagon className="w-4 h-4 text-red-500" />
                  </div>
                  <div className="text-3xl font-bold text-slate-900 tabular-nums mt-2">
                    {criticalHighCount}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    {severityCounts.CRITICAL} Critical · {severityCounts.HIGH} High
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-2 border-t-emerald-600 p-5 flex flex-col justify-between">
                  <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <span>Med &amp; Low</span>
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  </div>
                  <div className="text-3xl font-bold text-slate-900 tabular-nums mt-2">
                    {severityCounts.MEDIUM + severityCounts.LOW}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    {severityCounts.MEDIUM} Medium · {severityCounts.LOW} Low
                  </div>
                </div>
              </div>

              {/* Proportional Severity Bar */}
              <div className="bg-white rounded-2xl border border-slate-200 px-5 py-3.5">
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="font-semibold text-slate-700">Severity Distribution</span>
                  <span className="text-slate-500 tabular-nums">{totalIssues} total findings</span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden flex">
                  {totalIssues > 0 && (
                    <>
                      <div
                        className="bg-red-600"
                        style={{ width: `${(severityCounts.CRITICAL / totalIssues) * 100}%` }}
                      />
                      <div
                        className="bg-orange-500"
                        style={{ width: `${(severityCounts.HIGH / totalIssues) * 100}%` }}
                      />
                      <div
                        className="bg-amber-500"
                        style={{ width: `${(severityCounts.MEDIUM / totalIssues) * 100}%` }}
                      />
                      <div
                        className="bg-blue-600"
                        style={{ width: `${(severityCounts.LOW / totalIssues) * 100}%` }}
                      />
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* MIDDLE ROW: Tabbed Analytics + Scanner Matrix */}
          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <h2 className="text-sm font-semibold text-slate-900">Security Analytics</h2>
                <div className="inline-flex rounded-lg bg-slate-100 p-1">
                  <button
                    onClick={() => setChartTab('trend')}
                    className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                      chartTab === 'trend' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    Score Trend
                  </button>
                  <button
                    onClick={() => setChartTab('severity')}
                    className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                      chartTab === 'severity' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    Severity Breakdown
                  </button>
                </div>
              </div>

              {chartTab === 'trend' ? (
                scoreChartData.length === 0 ? (
                  <div className="h-60 rounded-xl bg-slate-50 border border-dashed border-slate-200 flex flex-col items-center justify-center text-center px-4">
                    <ShieldCheck className="w-7 h-7 text-slate-300 mb-2" />
                    <p className="text-sm font-medium text-slate-700">No score history yet</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Run a URL or ZIP scan above to plot your 0–100 security score trend.
                    </p>
                  </div>
                ) : (
                  <div className="h-60">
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
                )
              ) : summary?.totalScans === 0 ? (
                <div className="h-60 rounded-xl bg-slate-50 border border-dashed border-slate-200 flex flex-col items-center justify-center text-center px-4">
                  <AlertOctagon className="w-7 h-7 text-slate-300 mb-2" />
                  <p className="text-sm font-medium text-slate-700">No findings recorded</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Severity distribution appears automatically after your first scan.
                  </p>
                </div>
              ) : (
                <div className="h-60">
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

            {/* Right: Scanner Engine Matrix */}
            <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 mb-3">Scanner Modules</h2>
                <div className="space-y-2.5">
                  {[
                    { icon: Globe, name: 'WebsiteScanner', desc: 'HTTPS & redirect enforcement' },
                    { icon: Lock, name: 'SSLScanner', desc: 'TLS cert validity & expiry' },
                    { icon: Shield, name: 'SecurityHeaderScanner', desc: 'HSTS, CSP, XFO, CORS' },
                    { icon: PackageCheck, name: 'Secret & Dependency', desc: 'Gitleaks & OSV checks' },
                  ].map((mod) => {
                    const Icon = mod.icon;
                    return (
                      <div
                        key={mod.name}
                        className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="p-2 rounded-lg bg-white border border-slate-200 text-slate-700 shrink-0">
                            <Icon className="w-3.5 h-3.5" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900 truncate">{mod.name}</div>
                            <div className="text-[11px] text-slate-500 truncate">{mod.desc}</div>
                          </div>
                        </div>
                        <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                      </div>
                    );
                  })}
                </div>
              </div>

              <Link
                to="/scans/new?mode=ZIP"
                className="mt-4 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors"
              >
                <FileArchive className="w-3.5 h-3.5" />
                <span>Analyze Source-Code ZIP</span>
              </Link>
            </div>
          </div>

          {/* BOTTOM ROW: Recent Scan Activity */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">Recent Scan Activity</h2>
              <Link to="/scans/history" className="text-xs font-semibold text-blue-600 hover:text-blue-700">
                View full history
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="px-6 py-3 font-medium">Project</th>
                    <th className="px-6 py-3 font-medium">Type</th>
                    <th className="px-6 py-3 font-medium">Status</th>
                    <th className="px-6 py-3 font-medium">Score</th>
                    <th className="px-6 py-3 font-medium">Findings</th>
                    <th className="px-6 py-3 font-medium">Date</th>
                    <th className="px-6 py-3 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activity.recentScans.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-10 text-center text-slate-500">
                        No scans yet. Enter an authorized URL in the Command Center above or upload a ZIP.
                      </td>
                    </tr>
                  ) : (
                    activity.recentScans.map((scan) => (
                      <tr key={scan.id} className="hover:bg-slate-50/70">
                        <td className="px-6 py-3.5 font-medium text-slate-900">
                          {scan.project?.projectName}
                          {scan.project?.targetUrl && (
                            <div className="text-xs text-slate-400 truncate max-w-xs">
                              {scan.project.targetUrl}
                            </div>
                          )}
                        </td>
                        <td className="px-6 py-3.5 text-slate-600">{scan.scanType}</td>
                        <td className="px-6 py-3.5">
                          <StatusBadge status={scan.status} />
                        </td>
                        <td className={`px-6 py-3.5 font-semibold tabular-nums ${getScoreColor(scan.securityScore)}`}>
                          {scan.securityScore !== null && scan.securityScore !== undefined
                            ? `${scan.securityScore}/100`
                            : '—'}
                        </td>
                        <td className="px-6 py-3.5 text-slate-700 tabular-nums">
                          {scan._count?.vulnerabilities ?? 0}
                        </td>
                        <td className="px-6 py-3.5 text-slate-500 text-xs">{formatDate(scan.startedAt)}</td>
                        <td className="px-6 py-3.5 text-right">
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
