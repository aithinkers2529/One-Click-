import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Shield,
  Calendar,
  CheckCircle2,
  ScanSearch,
  FileText,
  History,
  KeyRound,
  FolderKanban,
  Copy,
  Check,
  LogOut,
  Save,
  AlertCircle,
  Crown,
  Sparkles,
  RefreshCw,
  Globe,
  FileArchive,
  ArrowUpRight,
  Lock,
} from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import { authAPI, billingAPI, dashboardAPI, projectsAPI } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { formatDate, getScoreColor, extractErrorMessage } from '../utils/formatters';
import { readSwrCache, writeSwrCache } from '../utils/swrCache';

function getRiskPillClass(risk) {
  switch (risk) {
    case 'LOW':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'MEDIUM':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'HIGH':
      return 'bg-orange-50 text-orange-700 border-orange-200';
    case 'CRITICAL':
      return 'bg-red-50 text-red-700 border-red-200';
    default:
      return 'bg-slate-50 text-slate-600 border-slate-200';
  }
}

export default function ProfilePage() {
  const { user: authUser, refreshProfile, logout } = useAuth();
  const navigate = useNavigate();

  const cachedProfile = readSwrCache('secscan_profile_cache');

  const [profile, setProfile] = useState(() =>
    cachedProfile?.profile ||
    (authUser ? { user: authUser, stats: { projectCount: 0, scanCount: 0 } } : null)
  );
  const [summary, setSummary] = useState(cachedProfile?.summary || null);
  const [billing, setBilling] = useState(cachedProfile?.billing || null);
  const [projects, setProjects] = useState(cachedProfile?.projects || []);
  const [loadingData, setLoadingData] = useState(!cachedProfile);
  const [loadError, setLoadError] = useState('');
  const [copiedId, setCopiedId] = useState(false);

  // Edit Name state
  const [nameInput, setNameInput] = useState(authUser?.name || '');
  const [savingName, setSavingName] = useState(false);
  const [nameMsg, setNameMsg] = useState({ type: '', text: '' });

  // Change Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [pwMsg, setPwMsg] = useState({ type: '', text: '' });

  const loadAll = useCallback(async () => {
    setLoadingData(true);
    setLoadError('');
    const results = await Promise.allSettled([
      authAPI.profile(),
      dashboardAPI.summary(),
      projectsAPI.list(),
      billingAPI.status(),
    ]);

    const [pRes, sRes, projRes, bRes] = results;

    if (pRes.status === 'fulfilled') {
      const pData = pRes.value.data.data;
      setProfile(pData);
      setNameInput((prev) => prev || pData?.user?.name || '');
    } else if (authUser) {
      setProfile((prev) => prev || { user: authUser, stats: { projectCount: 0, scanCount: 0 } });
    }

    if (sRes.status === 'fulfilled') {
      setSummary(sRes.value.data.data);
    }

    if (projRes.status === 'fulfilled') {
      setProjects(projRes.value.data.data || []);
    }

    if (bRes.status === 'fulfilled') {
      setBilling(bRes.value.data.data);
    }

    if (results.every((r) => r.status === 'rejected')) {
      setLoadError('Could not refresh account metrics from the server. Showing cached session data.');
    } else {
      writeSwrCache('secscan_profile_cache', {
        profile: pRes.status === 'fulfilled' ? pRes.value.data.data : profile,
        summary: sRes.status === 'fulfilled' ? sRes.value.data.data : summary,
        projects: projRes.status === 'fulfilled' ? projRes.value.data.data || [] : projects,
        billing: bRes.status === 'fulfilled' ? bRes.value.data.data : billing,
      });
    }

    setLoadingData(false);
  }, [authUser]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const currentUser = profile?.user || authUser;
  const plan = billing?.plan || summary?.plan || currentUser?.plan || 'FREE';
  const isPro = plan === 'PRO' || currentUser?.role === 'ADMIN';
  const projectCount = profile?.stats?.projectCount ?? summary?.totalProjects ?? projects.length ?? 0;
  const scanCount = profile?.stats?.scanCount ?? summary?.totalScans ?? 0;

  const initials = (currentUser?.name || currentUser?.email || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleCopyId = () => {
    if (!currentUser?.id) return;
    navigator.clipboard.writeText(currentUser.id);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 1800);
  };

  const handleUpdateName = async (e) => {
    e.preventDefault();
    setNameMsg({ type: '', text: '' });
    setSavingName(true);
    try {
      const res = await authAPI.updateProfile({ name: nameInput.trim() });
      setProfile((prev) => ({ ...(prev || {}), user: res.data.data.user }));
      await refreshProfile();
      setNameMsg({ type: 'success', text: 'Display name updated.' });
    } catch (err) {
      setNameMsg({ type: 'error', text: extractErrorMessage(err, 'Failed to update name.') });
    } finally {
      setSavingName(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwMsg({ type: '', text: '' });
    setSavingPassword(true);
    try {
      await authAPI.changePassword({
        ...(currentPassword ? { currentPassword } : {}),
        newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setPwMsg({ type: 'success', text: 'Password updated successfully.' });
    } catch (err) {
      const details = err?.response?.data?.error?.details;
      const msg = details?.length
        ? details.map((d) => d.message).join(' ')
        : extractErrorMessage(err, 'Failed to update password.');
      setPwMsg({ type: 'error', text: msg });
    } finally {
      setSavingPassword(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const severities = summary?.severityCounts || {};
  const totalFindings =
    (severities.CRITICAL || 0) +
    (severities.HIGH || 0) +
    (severities.MEDIUM || 0) +
    (severities.LOW || 0);

  return (
    <DashboardLayout
      title="Account Profile"
      subtitle="Manage your workspace identity, subscription plan, projects, and security settings"
      actions={
        <div className="flex items-center gap-2.5">
          <button
            onClick={loadAll}
            disabled={loadingData}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 disabled:opacity-60 transition-colors"
            title="Refresh profile data"
          >
            <RefreshCw className={`w-4 h-4 text-slate-500 ${loadingData ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 transition-colors"
          >
            <LogOut className="w-4 h-4 text-slate-500" />
            <span>Sign out</span>
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        {loadError && (
          <div className="animate-fade-in-up p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{loadError}</span>
            </div>
            <button onClick={loadAll} className="font-semibold underline hover:text-amber-900">
              Retry
            </button>
          </div>
        )}

        <div className="grid lg:grid-cols-12 gap-6">
          {/* Left: Identity, Plan, Stats & Edit Display Name */}
          <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-6 space-y-6 animate-fade-in-up stagger-1 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5">
              <div className="flex items-center gap-4">
                <div className="relative w-14 h-14 rounded-full bg-gradient-to-br from-slate-900 to-blue-900 text-white flex items-center justify-center shrink-0 font-bold text-lg shadow-sm">
                  {initials}
                  <span
                    className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-white"
                    title="Active session"
                  />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold text-slate-900">
                      {currentUser?.name || currentUser?.email || 'Workspace User'}
                    </h2>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                        isPro
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      {isPro && <Crown className="w-3 h-3 text-emerald-600" />}
                      {plan} PLAN
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-blue-50 text-blue-700 border border-blue-200">
                      {currentUser?.role || 'USER'}
                    </span>
                  </div>
                  <p className="text-sm text-slate-500 mt-0.5">
                    {currentUser?.email || 'Signed-in workspace account'}
                  </p>
                </div>
              </div>

              {currentUser?.id && (
                <button
                  onClick={handleCopyId}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-mono text-slate-600 transition-colors"
                  title="Copy User ID"
                >
                  {copiedId ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedId ? 'Copied!' : `ID: ${currentUser.id.slice(0, 8)}…`}</span>
                </button>
              )}
            </div>

            {/* 4-Card Metrics Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 text-sm">
              <div className="card-interactive animate-fade-in-up stagger-1 p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                  <Crown className="w-3.5 h-3.5 text-blue-600" />
                  <span>Plan Quota</span>
                </div>
                <div className="mt-1.5 font-semibold text-slate-900">
                  {isPro
                    ? 'Unlimited'
                    : `${billing?.scansRemaining ?? summary?.scansRemaining ?? 0} left`}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {isPro ? 'Pro active' : `${scanCount}/${billing?.freeScanLimit ?? 2} free used`}
                </div>
              </div>

              <div className="card-interactive animate-fade-in-up stagger-2 p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                  <FolderKanban className="w-3.5 h-3.5 text-slate-500" />
                  <span>Projects</span>
                </div>
                <div className="mt-1.5 font-semibold text-slate-900 tabular-nums text-base">
                  {projectCount}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">Tracked targets</div>
              </div>

              <div className="card-interactive animate-fade-in-up stagger-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                  <ScanSearch className="w-3.5 h-3.5 text-slate-500" />
                  <span>Total Scans</span>
                </div>
                <div className="mt-1.5 font-semibold text-slate-900 tabular-nums text-base">
                  {scanCount}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">URL &amp; ZIP audits</div>
              </div>

              <div className="card-interactive animate-fade-in-up stagger-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                  <Shield className="w-3.5 h-3.5 text-slate-500" />
                  <span>Latest Score</span>
                </div>
                <div
                  className={`mt-1.5 font-semibold tabular-nums text-base ${getScoreColor(
                    summary?.latestSecurityScore
                  )}`}
                >
                  {summary?.latestSecurityScore !== null && summary?.latestSecurityScore !== undefined
                    ? `${summary.latestSecurityScore}/100`
                    : '—'}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {summary?.latestScan?.overallRisk
                    ? `${summary.latestScan.overallRisk} risk`
                    : 'No completed scan'}
                </div>
              </div>
            </div>

            {/* Workspace Findings Summary Strip */}
            <div className="p-4 rounded-xl bg-slate-50/80 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-slate-900">
                  Workspace Findings Breakdown ({totalFindings} total)
                </div>
                <div className="flex flex-wrap items-center gap-2 mt-2">
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-red-50 text-red-700 border border-red-200 tabular-nums">
                    Critical: {severities.CRITICAL || 0}
                  </span>
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-orange-50 text-orange-700 border border-orange-200 tabular-nums">
                    High: {severities.HIGH || 0}
                  </span>
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 tabular-nums">
                    Medium: {severities.MEDIUM || 0}
                  </span>
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 tabular-nums">
                    Low: {severities.LOW || 0}
                  </span>
                </div>
              </div>

              {summary?.latestScan?.id ? (
                <Link
                  to={`/scans/${summary.latestScan.id}/results`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  <span>Latest Report</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              ) : (
                <Link
                  to="/scans/new"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition-colors"
                >
                  <span>Run First Scan</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>

            {/* Edit Display Name Form */}
            <form onSubmit={handleUpdateName} className="pt-4 border-t border-slate-100 space-y-3">
              <label className="block text-sm font-semibold text-slate-900">Edit Display Name</label>
              {nameMsg.text && (
                <div
                  className={`p-2.5 rounded-lg text-xs flex items-center gap-2 ${
                    nameMsg.type === 'success'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-red-50 text-red-700 border border-red-200'
                  }`}
                >
                  {nameMsg.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0" />
                  )}
                  <span>{nameMsg.text}</span>
                </div>
              )}
              <div className="flex gap-2.5">
                <input
                  type="text"
                  required
                  minLength={2}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Enter your display name"
                  className="flex-1 px-3.5 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <button
                  type="submit"
                  disabled={savingName}
                  className="btn-premium inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  <span>{savingName ? 'Saving...' : 'Save'}</span>
                </button>
              </div>
            </form>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 pt-1">
              <div className="flex items-center gap-2">
                <Calendar className="w-3.5 h-3.5" />
                <span>Member since {formatDate(currentUser?.createdAt)}</span>
              </div>
              {!isPro && (
                <Link
                  to="/upgrade"
                  className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:text-blue-700"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Upgrade to Pro (₹1)</span>
                </Link>
              )}
            </div>
          </div>

          {/* Right: Password Settings, Protections & Quick Shortcuts */}
          <div className="lg:col-span-5 space-y-5">
            <form
              onSubmit={handleChangePassword}
              className="bg-white rounded-xl border border-slate-200 p-5 space-y-3.5 animate-fade-in-up stagger-2 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <KeyRound className="w-4 h-4 text-slate-600" />
                  <span>Update / Set Password</span>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                  <Lock className="w-3 h-3" />
                  bcrypt (12 rounds)
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Leave current password blank if you signed in with Google and want to add a password.
              </p>

              {pwMsg.text && (
                <div
                  className={`p-2.5 rounded-lg text-xs flex items-center gap-2 ${
                    pwMsg.type === 'success'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-red-50 text-red-700 border border-red-200'
                  }`}
                >
                  {pwMsg.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0" />
                  )}
                  <span>{pwMsg.text}</span>
                </div>
              )}

              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Current password (optional for Google accounts)"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (8+ chars, 1 uppercase, 1 number)"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                type="submit"
                disabled={savingPassword}
                className="btn-premium w-full py-2 px-4 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
              >
                {savingPassword ? 'Updating...' : 'Update Password'}
              </button>
            </form>

            <div className="bg-white rounded-xl border border-slate-200 p-5 animate-fade-in-up stagger-3 shadow-xs">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">Active Account Protections</h3>
              <ul className="space-y-2.5 text-xs text-slate-600">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>JWT Bearer session with automatic expiration</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Project-level isolation (only your scans are accessible)</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Rate-limited scanning &amp; SSRF / Zip-Slip guardrails active</span>
                </li>
              </ul>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5 animate-fade-in-up stagger-4 shadow-xs">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">Quick Navigation</h3>
              <div className="grid grid-cols-3 gap-2.5">
                <Link
                  to="/scans/new"
                  className="card-interactive p-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-center text-xs font-medium text-slate-700 flex flex-col items-center gap-1.5"
                >
                  <ScanSearch className="w-4 h-4 text-blue-600" />
                  <span>New Scan</span>
                </Link>
                <Link
                  to="/scans/history"
                  className="card-interactive p-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-center text-xs font-medium text-slate-700 flex flex-col items-center gap-1.5"
                >
                  <History className="w-4 h-4 text-slate-600" />
                  <span>History</span>
                </Link>
                <Link
                  to="/reports"
                  className="card-interactive p-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-center text-xs font-medium text-slate-700 flex flex-col items-center gap-1.5"
                >
                  <FileText className="w-4 h-4 text-emerald-600" />
                  <span>Reports</span>
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom: My Projects Table */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden animate-fade-in-up stagger-5 shadow-xs">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <FolderKanban className="w-4 h-4 text-slate-600" />
              <h3 className="text-sm font-semibold text-slate-900">
                Your Projects ({projects.length})
              </h3>
            </div>
            <Link
              to="/scans/new"
              className="btn-premium inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
            >
              <span>+ New Project Scan</span>
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3 font-medium">Project Name</th>
                  <th className="px-5 py-3 font-medium">Target</th>
                  <th className="px-5 py-3 font-medium">Latest Audit</th>
                  <th className="px-5 py-3 font-medium">Scans</th>
                  <th className="px-5 py-3 font-medium">Latest Score</th>
                  <th className="px-5 py-3 font-medium">Created</th>
                  <th className="px-5 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {projects.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-10 text-center text-slate-500">
                      <div className="flex flex-col items-center gap-2">
                        <FolderKanban className="w-6 h-6 text-slate-400" />
                        <span>No projects yet. Start your first scan to create a project.</span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  projects.map((p, idx) => {
                    const latest = p.scans?.[0];
                    const isUrl = Boolean(p.targetUrl);
                    return (
                      <tr
                        key={p.id}
                        style={{ animationDelay: `${Math.min(idx * 50, 300)}ms` }}
                        className="animate-slide-in hover:bg-slate-50/80 transition-colors"
                      >
                        <td className="px-5 py-3.5 font-semibold text-slate-900">{p.projectName}</td>
                        <td className="px-5 py-3.5 text-xs text-slate-500 max-w-xs">
                          <div className="inline-flex items-center gap-1.5 truncate max-w-full">
                            {isUrl ? (
                              <Globe className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                            ) : (
                              <FileArchive className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                            )}
                            <span className="truncate">{p.targetUrl || 'Source Code ZIP'}</span>
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          {latest ? (
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${getRiskPillClass(
                                latest.overallRisk
                              )}`}
                            >
                              {latest.overallRisk || latest.status}
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-slate-700 tabular-nums font-medium">
                          {p._count?.scans ?? 0}
                        </td>
                        <td
                          className={`px-5 py-3.5 font-semibold tabular-nums ${getScoreColor(
                            latest?.securityScore
                          )}`}
                        >
                          {latest?.securityScore !== null && latest?.securityScore !== undefined
                            ? `${latest.securityScore}/100`
                            : '—'}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-500">
                          {formatDate(latest?.completedAt || p.createdAt)}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          {latest?.id ? (
                            <Link
                              to={`/scans/${latest.id}/results`}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
                            >
                              <span>View Report</span>
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </Link>
                          ) : (
                            <Link
                              to="/scans/new"
                              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900"
                            >
                              <span>Scan</span>
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </Link>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
