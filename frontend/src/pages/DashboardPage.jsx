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
  History,
  Download,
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
} from 'recharts';
import DashboardLayout from '../layouts/DashboardLayout';
import StatusBadge from '../components/StatusBadge';
import { dashboardAPI, scansAPI } from '../services/api';
import { formatDate, getScoreColor, extractErrorMessage, triggerPdfDownload } from '../utils/formatters';

function ScoreRadialRing({ score }) {
  const hasScore = score !== null && score !== undefined;
  const pct = hasScore ? Math.max(0, Math.min(100, score)) : 0;
  const radius = 40;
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
    <div className="relative w-24 h-24 flex items-center justify-center shrink-0">
      <svg className="w-24 h-24 -rotate-90" viewBox="0 0 100 100">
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
        <span className={`text-xl font-bold tabular-nums ${getScoreColor(score)}`}>
          {hasScore ? score : '—'}
        </span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
          / 100
        </span>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const cachedDash = (() => {
    try {
      const raw = sessionStorage.getItem('secscan_dash_cache');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  })();

  const [summary, setSummary] = useState(cachedDash?.summary || null);
  const [activity, setActivity] = useState(
    cachedDash?.activity || { recentScans: [], scoreHistory: [] }
  );
  const [chartTab, setChartTab] = useState('trend');
  const [loading, setLoading] = useState(!cachedDash);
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
        try {
          sessionStorage.setItem(
            'secscan_dash_cache',
            JSON.stringify({ summary: sumRes.data.data, activity: actRes.data.data })
          );
        } catch {
          // ignore storage quota errors
        }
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
      setQuickError('Please confirm target authorization before scanning.');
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
    { name: 'Critical', count: severityCounts.CRITICAL },
    { name: 'High', count: severityCounts.HIGH },
    { name: 'Medium', count: severityCounts.MEDIUM },
    { name: 'Low', count: severityCounts.LOW },
  ];

  const scoreChartData = (activity.scoreHistory || []).map((item, idx) => ({
    label: item.project?.projectName?.slice(0, 14) || `Scan ${idx + 1}`,
    score: item.securityScore,
  }));

  const latestScore = summary?.latestSecurityScore;
  const criticalHighCount = severityCounts.CRITICAL + severityCounts.HIGH;

  return (
    <DashboardLayout
      title="Security Overview"
      subtitle="Pre-deployment vulnerability posture, quick scan launcher, and recent scan history"
      actions={
        <div className="flex items-center gap-2.5">
          <Link
            to="/scans/new?mode=ZIP"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 transition-colors"
          >
            <FileArchive className="w-4 h-4 text-slate-500" />
            <span className="hidden sm:inline">Upload ZIP</span>
          </Link>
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
        <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex flex-wrap items-center justify-between gap-3">
          <span>{error}</span>
          {error.toLowerCase().includes('upgrade') && (
            <Link
              to="/upgrade"
              className="px-3.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
            >
              Upgrade to Pro →
            </Link>
          )}
        </div>
      )}

      {loading ? (
        <div className="space-y-6">
          <div className="grid lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 h-56 rounded-xl bg-white border border-slate-200 p-5 animate-pulse" />
            <div className="lg:col-span-7 grid grid-cols-2 gap-4">
              <div className="h-26 rounded-xl bg-white border border-slate-200 animate-pulse" />
              <div className="h-26 rounded-xl bg-white border border-slate-200 animate-pulse" />
              <div className="h-26 rounded-xl bg-white border border-slate-200 animate-pulse" />
              <div className="h-26 rounded-xl bg-white border border-slate-200 animate-pulse" />
            </div>
          </div>
          <div className="h-48 rounded-xl bg-white border border-slate-200 animate-pulse" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* TOP ROW: Score + Quick Scan (Left) & Uniform 4-Card KPI Grid (Right) */}
          <div className="grid lg:grid-cols-12 gap-5">
            {/* Left: Premium Score + 1-Click Quick Scan Card */}
            <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between shadow-xs card-interactive animate-fade-in-up stagger-1">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-blue-50 border border-blue-200/80 text-[11px] font-semibold uppercase tracking-wider text-blue-700">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
                    <span>Latest Security Score</span>
                  </div>
                  <h2 className="text-base font-semibold text-slate-900 mt-2">
                    {latestScore !== null && latestScore !== undefined
                      ? summary?.latestScan?.project?.projectName || 'Latest Assessment'
                      : 'Ready for First Scan'}
                  </h2>
                  <p className="text-xs text-slate-600 mt-1">
                    {latestScore !== null && latestScore !== undefined
                      ? `Overall Risk: ${summary?.latestScan?.overallRisk || 'N/A'} · ${formatDate(
                          summary?.latestScan?.completedAt || summary?.latestScan?.startedAt
                        )}`
                      : 'Enter an authorized URL below or pick a quick preset.'}
                  </p>
                </div>
                <ScoreRadialRing score={latestScore} />
              </div>

              {/* High-Contrast Quick URL Scan Bar */}
              <form onSubmit={handleQuickScan} className="mt-4 pt-4 border-t border-slate-200 space-y-2.5">
                {quickError && (
                  <div className="text-xs text-red-600 flex flex-wrap items-center justify-between gap-2 animate-shake">
                    <span className="flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{quickError}</span>
                    </span>
                    {quickError.toLowerCase().includes('upgrade') && (
                      <Link to="/upgrade" className="font-semibold text-blue-600 hover:underline">
                        Pay &amp; Upgrade →
                      </Link>
                    )}
                  </div>
                )}
                <div className="flex gap-2">
                  <input
                    type="url"
                    required
                    value={quickUrl}
                    onChange={(e) => setQuickUrl(e.target.value)}
                    placeholder="https://example.com"
                    className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-slate-50 border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-500"
                  />
                  <button
                    type="submit"
                    disabled={quickSubmitting}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-50 btn-premium shrink-0"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>{quickSubmitting ? 'Starting...' : 'Scan'}</span>
                  </button>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={quickAuth}
                      onChange={(e) => setQuickAuth(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span>I confirm authorization</span>
                  </label>
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <span className="text-slate-400">Try:</span>
                    <button
                      type="button"
                      onClick={() => {
                        setQuickUrl('https://example.com');
                        setQuickAuth(true);
                        setQuickError('');
                      }}
                      className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-600 font-medium transition-colors"
                    >
                      example.com
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setQuickUrl('https://www.iana.org');
                        setQuickAuth(true);
                        setQuickError('');
                      }}
                      className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-600 font-medium transition-colors"
                    >
                      iana.org
                    </button>
                  </div>
                </div>
              </form>
            </div>

            {/* Right: Uniform 2x2 KPI Cards with colored icon badges */}
            <div className="lg:col-span-7 grid grid-cols-2 gap-4">
              <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between card-interactive animate-fade-in-up stagger-1 shadow-xs">
                <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <span>Total Projects</span>
                  <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                    <FolderKanban className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-3xl font-bold text-slate-900 tabular-nums mt-2">
                  {summary?.totalProjects ?? 0}
                </div>
                <div className="text-xs text-slate-600 mt-1">
                  Monitored URLs &amp; source-code archives
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between card-interactive animate-fade-in-up stagger-2 shadow-xs">
                <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <span>Total Scans</span>
                  <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    <Activity className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-3xl font-bold text-slate-900 tabular-nums mt-2">
                  {summary?.totalScans ?? 0}
                </div>
                <div className="text-xs text-slate-600 mt-1">
                  Completed &amp; in-progress assessments
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between card-interactive animate-fade-in-up stagger-3 shadow-xs">
                <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <span>Critical &amp; High</span>
                  <div className="w-8 h-8 rounded-lg bg-red-50 text-red-600 flex items-center justify-center">
                    <AlertOctagon className="w-4 h-4" />
                  </div>
                </div>
                <div
                  className={`text-3xl font-bold tabular-nums mt-2 ${
                    criticalHighCount > 0 ? 'text-red-600' : 'text-slate-900'
                  }`}
                >
                  {criticalHighCount}
                </div>
                <div className="text-xs text-slate-600 mt-1">
                  {severityCounts.CRITICAL} Critical · {severityCounts.HIGH} High priority
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between card-interactive animate-fade-in-up stagger-4 shadow-xs">
                <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <span>Medium &amp; Low</span>
                  <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-3xl font-bold text-slate-900 tabular-nums mt-2">
                  {severityCounts.MEDIUM + severityCounts.LOW}
                </div>
                <div className="text-xs text-slate-600 mt-1">
                  {severityCounts.MEDIUM} Medium · {severityCounts.LOW} Low · {totalIssues} total
                </div>
              </div>
            </div>
          </div>

          {/* PROMINENT SCAN HISTORY TABLE (Visible immediately above the fold) */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-slate-600" />
                <h2 className="text-sm font-semibold text-slate-900">Recent Scan History</h2>
              </div>
              <Link
                to="/scans/history"
                className="text-xs font-semibold text-blue-600 hover:text-blue-700"
              >
                View all history →
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3 font-medium">Project &amp; Target</th>
                    <th className="px-5 py-3 font-medium">Type</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 font-medium">Score</th>
                    <th className="px-5 py-3 font-medium">Findings</th>
                    <th className="px-5 py-3 font-medium">Date</th>
                    <th className="px-5 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activity.recentScans.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-5 py-10 text-center">
                        <div className="flex flex-col items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center">
                            <History className="w-5 h-5" />
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-slate-900">No scan history yet</p>
                            <p className="text-xs text-slate-500 mt-0.5">
                              Run a quick URL check above or upload a source ZIP to populate your audit log.
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
                            <Link
                              to="/scans/new?mode=URL"
                              className="btn-premium inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
                            >
                              <Globe className="w-3.5 h-3.5" />
                              <span>Start URL Scan</span>
                            </Link>
                            <Link
                              to="/scans/new?mode=ZIP"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50"
                            >
                              <FileArchive className="w-3.5 h-3.5" />
                              <span>Upload Source ZIP</span>
                            </Link>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    activity.recentScans.map((scan, idx) => (
                      <tr
                        key={scan.id}
                        className="hover:bg-slate-50/80 transition-colors animate-slide-in"
                        style={{ animationDelay: `${Math.min(idx * 45, 320)}ms` }}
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
                        <td className="px-5 py-3.5 text-slate-600 text-xs">{formatDate(scan.startedAt)}</td>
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
                              <span>Inspect</span>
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
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* BOTTOM ROW: Tabbed Analytics + Scanner Capabilities */}
          <div className="grid lg:grid-cols-12 gap-5">
            <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 p-5">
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
                  <div className="h-52 rounded-lg bg-slate-50 border border-dashed border-slate-200 flex flex-col items-center justify-center text-center px-4">
                    <ShieldCheck className="w-6 h-6 text-slate-400 mb-2" />
                    <p className="text-sm font-medium text-slate-700">No score history yet</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Completed scans will plot your 0–100 security score trend here.
                    </p>
                  </div>
                ) : (
                  <div className="h-52">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={scoreChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#475569' }} />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#475569' }} />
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
                <div className="h-52 rounded-lg bg-slate-50 border border-dashed border-slate-200 flex flex-col items-center justify-center text-center px-4">
                  <AlertOctagon className="w-6 h-6 text-slate-400 mb-2" />
                  <p className="text-sm font-medium text-slate-700">No findings recorded</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Severity breakdown appears automatically after your first scan.
                  </p>
                </div>
              ) : (
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={severityChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                      <Tooltip />
                      <Bar dataKey="count" fill="#0F172A" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-sm font-semibold text-slate-900">Scanner Modules</h2>
                  <span className="text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                    4 Active
                  </span>
                </div>
                <div className="space-y-2.5">
                  {[
                    { icon: Globe, name: 'WebsiteScanner', desc: 'HTTPS, redirects & cookie flags', mode: 'URL' },
                    { icon: Lock, name: 'SSLScanner', desc: 'TLS certificate validity & expiry', mode: 'URL' },
                    { icon: Shield, name: 'SecurityHeaderScanner', desc: 'HSTS, CSP, X-Frame-Options, CORS', mode: 'URL' },
                    { icon: PackageCheck, name: 'Secret & Dependency', desc: 'Gitleaks & OSV vulnerability checks', mode: 'ZIP' },
                  ].map((mod, idx) => {
                    const Icon = mod.icon;
                    return (
                      <Link
                        key={mod.name}
                        to={`/scans/new?mode=${mod.mode}`}
                        className={`card-interactive p-2.5 rounded-lg bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3 hover:bg-white transition-colors animate-slide-in stagger-${idx + 1}`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="p-1.5 rounded-md bg-white border border-slate-200 text-blue-600 shrink-0">
                            <Icon className="w-3.5 h-3.5" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900 truncate">{mod.name}</div>
                            <div className="text-[11px] text-slate-600 truncate">{mod.desc}</div>
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 shrink-0">
                          <span>Ready</span>
                          <ArrowUpRight className="w-3 h-3 text-slate-400" />
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
