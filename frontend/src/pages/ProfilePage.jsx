import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  User,
  Mail,
  Shield,
  LifeBuoy,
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
  Pencil,
  ShieldCheck,
  CreditCard,
  HelpCircle,
  Eye,
  EyeOff,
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

const PROFILE_TABS = [
  { id: 'profile', label: 'My Profile', icon: User },
  { id: 'account', label: 'Account', icon: Mail },
  { id: 'security', label: 'Security', icon: Shield },
  { id: 'support', label: 'Support', icon: LifeBuoy },
];

export default function ProfilePage() {
  const { user: authUser, refreshProfile, logout } = useAuth();
  const navigate = useNavigate();

  const cachedProfile = readSwrCache('secscan_profile_cache');

  const [activeTab, setActiveTab] = useState('profile');
  const [editingProfile, setEditingProfile] = useState(false);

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
  const [copiedDiag, setCopiedDiag] = useState(false);

  // Edit Name & Bio state
  const [nameInput, setNameInput] = useState(authUser?.name || '');
  const [bioInput, setBioInput] = useState(() => localStorage.getItem('secscan_user_bio') || '');
  const [savingName, setSavingName] = useState(false);
  const [nameMsg, setNameMsg] = useState({ type: '', text: '' });

  // Change Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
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

  const handleCopyDiagnostics = () => {
    const diag = `User ID: ${currentUser?.id || 'N/A'}\nEmail: ${currentUser?.email || 'N/A'}\nPlan: ${plan}\nRole: ${currentUser?.role || 'USER'}\nProjects: ${projectCount}\nScans: ${scanCount}`;
    navigator.clipboard.writeText(diag);
    setCopiedDiag(true);
    setTimeout(() => setCopiedDiag(false), 2000);
  };

  const handleUpdateName = async (e) => {
    e.preventDefault();
    setNameMsg({ type: '', text: '' });
    setSavingName(true);
    try {
      const res = await authAPI.updateProfile({ name: nameInput.trim() });
      localStorage.setItem('secscan_user_bio', bioInput.trim());
      setProfile((prev) => ({ ...(prev || {}), user: res.data.data.user }));
      await refreshProfile();
      setEditingProfile(false);
      setNameMsg({ type: 'success', text: 'Profile details updated successfully.' });
    } catch (err) {
      setNameMsg({ type: 'error', text: extractErrorMessage(err, 'Failed to update profile.') });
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
      title="Account & Preferences"
      subtitle="Manage your profile identity, account plan, security settings, and support"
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
            onClick={() => setActiveTab('security')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 transition-colors"
          >
            <Shield className="w-4 h-4 text-blue-600" />
            <span className="hidden sm:inline">Security &amp; Sessions</span>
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

        {/* Top Profile Summary Banner */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4 shadow-xs animate-fade-in-up">
          <div className="flex items-center gap-4">
            <div className="relative w-14 h-14 rounded-2xl bg-gradient-to-br from-slate-900 to-blue-900 text-white flex items-center justify-center shrink-0 font-bold text-lg shadow-sm">
              {initials}
              <span
                className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-white"
                title="Active session"
              />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 border border-slate-200 text-[10px] font-semibold uppercase tracking-wider">
                  Account &amp; Preferences
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold border ${
                    isPro
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-blue-50 text-blue-700 border-blue-200'
                  }`}
                >
                  {isPro && <Crown className="w-3 h-3 text-emerald-600" />}
                  {plan} PLAN
                </span>
              </div>
              <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                {currentUser?.name || currentUser?.email || 'Workspace User'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                {currentUser?.email || 'Signed-in account'} · {currentUser?.role || 'USER'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {currentUser?.id && (
              <button
                onClick={handleCopyId}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-mono text-slate-600 transition-colors"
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
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        </div>

        {/* Main 2-Column Sidebar + Tab Content */}
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Left Sidebar Menu (Only My Profile, Account, Security, Support) */}
          <aside className="lg:col-span-3 bg-white rounded-xl border border-slate-200 p-2.5 space-y-1 shadow-xs animate-fade-in-up stagger-1">
            {PROFILE_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-all text-left ${
                    isActive
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-blue-400' : 'text-slate-500'}`} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </aside>

          {/* Right Tab Content */}
          <div className="lg:col-span-9 space-y-5">
            {/* TAB 1: MY PROFILE */}
            {activeTab === 'profile' && (
              <div key="tab-profile" className="space-y-5 animate-fade-in-up">
                {/* Section Header */}
                <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-3 shadow-xs">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">My Profile Information</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      View and manage your Pre-Deploy Scanner identity and workspace overview.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingProfile((v) => !v);
                      setNameMsg({ type: '', text: '' });
                    }}
                    className={`btn-premium inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold ${
                      editingProfile
                        ? 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                        : 'bg-blue-600 text-white hover:bg-blue-700'
                    }`}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>{editingProfile ? 'Cancel Edit' : 'Edit Profile'}</span>
                  </button>
                </div>

                {nameMsg.text && (
                  <div
                    className={`p-3 rounded-xl text-xs flex items-center gap-2 animate-fade-in-up ${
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

                <div className="grid md:grid-cols-2 gap-5">
                  {/* Personal Information Card */}
                  <form
                    onSubmit={handleUpdateName}
                    className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 shadow-xs"
                  >
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-700 border-b border-slate-100 pb-3">
                      <User className="w-4 h-4 text-blue-600" />
                      <span>Personal Information</span>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        disabled={!editingProfile}
                        value={nameInput}
                        onChange={(e) => setNameInput(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm text-slate-900 bg-white disabled:bg-slate-50 disabled:text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                        Account Email (Verified &amp; Locked)
                      </label>
                      <input
                        type="email"
                        disabled
                        value={currentUser?.email || ''}
                        className="w-full px-3.5 py-2 rounded-lg border border-slate-200 bg-slate-50 text-sm text-slate-500 cursor-not-allowed"
                      />
                      <p className="text-[11px] text-slate-400 mt-1">
                        Primary login email cannot be changed directly without verification.
                      </p>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                        Short Biography / Role Note (Optional)
                      </label>
                      <textarea
                        rows={3}
                        disabled={!editingProfile}
                        value={bioInput}
                        onChange={(e) => setBioInput(e.target.value)}
                        placeholder="Full-stack developer, DevSecOps lead, or release engineer..."
                        className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm text-slate-900 bg-white disabled:bg-slate-50 disabled:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                      />
                    </div>

                    {editingProfile && (
                      <button
                        type="submit"
                        disabled={savingName}
                        className="btn-premium w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-50"
                      >
                        <Save className="w-4 h-4" />
                        <span>{savingName ? 'Saving Changes...' : 'Save Profile Changes'}</span>
                      </button>
                    )}
                  </form>

                  {/* Workspace & Audit Details Card */}
                  <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 shadow-xs">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-700 border-b border-slate-100 pb-3">
                      <ShieldCheck className="w-4 h-4 text-emerald-600" />
                      <span>Workspace Details</span>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="card-interactive p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                        <div className="text-[11px] font-medium text-slate-500">Projects</div>
                        <div className="text-xl font-bold text-slate-900 mt-1 tabular-nums">
                          {projectCount}
                        </div>
                      </div>
                      <div className="card-interactive p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                        <div className="text-[11px] font-medium text-slate-500">Total Scans</div>
                        <div className="text-xl font-bold text-slate-900 mt-1 tabular-nums">
                          {scanCount}
                        </div>
                      </div>
                      <div className="card-interactive p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                        <div className="text-[11px] font-medium text-slate-500">Latest Score</div>
                        <div
                          className={`text-xl font-bold mt-1 tabular-nums ${getScoreColor(
                            summary?.latestSecurityScore
                          )}`}
                        >
                          {summary?.latestSecurityScore !== null &&
                          summary?.latestSecurityScore !== undefined
                            ? `${summary.latestSecurityScore}/100`
                            : '—'}
                        </div>
                      </div>
                      <div className="card-interactive p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                        <div className="text-[11px] font-medium text-slate-500">Plan Tier</div>
                        <div className="text-sm font-bold text-slate-900 mt-1.5">
                          {isPro ? 'Pro Unlimited' : 'Free (2 Scans)'}
                        </div>
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Workspace Role</span>
                        <span className="font-semibold text-slate-900">{currentUser?.role || 'USER'}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Member Since</span>
                        <span className="font-medium text-slate-800">
                          {formatDate(currentUser?.createdAt)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Findings Logged</span>
                        <span className="font-semibold text-slate-900 tabular-nums">{totalFindings}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Your Projects Table */}
                <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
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
                          <th className="px-5 py-3 font-medium text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {projects.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="px-5 py-8 text-center text-slate-500 text-xs">
                              No projects yet. Start your first scan to create a project.
                            </td>
                          </tr>
                        ) : (
                          projects.map((p, idx) => {
                            const latest = p.scans?.[0];
                            const isUrl = Boolean(p.targetUrl);
                            return (
                              <tr
                                key={p.id}
                                style={{ animationDelay: `${Math.min(idx * 45, 280)}ms` }}
                                className="animate-slide-in hover:bg-slate-50/80 transition-colors"
                              >
                                <td className="px-5 py-3 font-semibold text-slate-900">{p.projectName}</td>
                                <td className="px-5 py-3 text-xs text-slate-500 max-w-xs">
                                  <div className="inline-flex items-center gap-1.5 truncate max-w-full">
                                    {isUrl ? (
                                      <Globe className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                                    ) : (
                                      <FileArchive className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                                    )}
                                    <span className="truncate">{p.targetUrl || 'Source Code ZIP'}</span>
                                  </div>
                                </td>
                                <td className="px-5 py-3">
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
                                <td className="px-5 py-3 text-slate-700 tabular-nums font-medium">
                                  {p._count?.scans ?? 0}
                                </td>
                                <td
                                  className={`px-5 py-3 font-semibold tabular-nums ${getScoreColor(
                                    latest?.securityScore
                                  )}`}
                                >
                                  {latest?.securityScore !== null && latest?.securityScore !== undefined
                                    ? `${latest.securityScore}/100`
                                    : '—'}
                                </td>
                                <td className="px-5 py-3 text-right">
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
            )}

            {/* TAB 2: ACCOUNT */}
            {activeTab === 'account' && (
              <div key="tab-account" className="space-y-5 animate-fade-in-up">
                <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
                  <h3 className="text-base font-semibold text-slate-900">Account &amp; Subscription</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Review your plan quota, Cashfree billing status, findings summary, and quick shortcuts.
                  </p>
                </div>

                <div className="grid md:grid-cols-2 gap-5">
                  <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 shadow-xs">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-700">
                        <CreditCard className="w-4 h-4 text-blue-600" />
                        <span>Plan &amp; Billing</span>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                          isPro
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {plan} PLAN
                      </span>
                    </div>

                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-sm font-semibold text-slate-900">
                        {isPro ? 'Unlimited Pre-Deployment Scans' : 'Free Starter Quota'}
                      </div>
                      <p className="text-xs text-slate-600 mt-1">
                        {isPro
                          ? 'Your Pro workspace includes unlimited URL & Source ZIP audits, PDF exports, and full release gate checks.'
                          : `${billing?.scansRemaining ?? summary?.scansRemaining ?? 0} of ${
                              billing?.freeScanLimit ?? 2
                            } free scans remaining.`}
                      </p>
                    </div>

                    {!isPro && (
                      <Link
                        to="/upgrade"
                        className="btn-premium w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
                      >
                        <Sparkles className="w-4 h-4" />
                        <span>Upgrade to Pro (₹19)</span>
                      </Link>
                    )}
                  </div>

                  <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 shadow-xs">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-700">
                      <Shield className="w-4 h-4 text-emerald-600" />
                      <span>Workspace Findings Summary</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5 text-xs">
                      <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 font-semibold">
                        Critical: {severities.CRITICAL || 0}
                      </div>
                      <div className="p-3 rounded-lg bg-orange-50 border border-orange-200 text-orange-700 font-semibold">
                        High: {severities.HIGH || 0}
                      </div>
                      <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-700 font-semibold">
                        Medium: {severities.MEDIUM || 0}
                      </div>
                      <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 font-semibold">
                        Low: {severities.LOW || 0}
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2 pt-1">
                      <Link
                        to="/scans/new"
                        className="card-interactive p-2.5 rounded-lg border border-slate-200 text-center text-xs font-medium text-slate-700 flex flex-col items-center gap-1"
                      >
                        <ScanSearch className="w-4 h-4 text-blue-600" />
                        <span>New Scan</span>
                      </Link>
                      <Link
                        to="/scans/history"
                        className="card-interactive p-2.5 rounded-lg border border-slate-200 text-center text-xs font-medium text-slate-700 flex flex-col items-center gap-1"
                      >
                        <History className="w-4 h-4 text-slate-600" />
                        <span>History</span>
                      </Link>
                      <Link
                        to="/reports"
                        className="card-interactive p-2.5 rounded-lg border border-slate-200 text-center text-xs font-medium text-slate-700 flex flex-col items-center gap-1"
                      >
                        <FileText className="w-4 h-4 text-emerald-600" />
                        <span>Reports</span>
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: SECURITY */}
            {activeTab === 'security' && (
              <div key="tab-security" className="space-y-5 animate-fade-in-up">
                <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
                  <h3 className="text-base font-semibold text-slate-900">Security &amp; Credentials</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Update your password and verify active session &amp; scanner isolation protections.
                  </p>
                </div>

                <div className="grid md:grid-cols-2 gap-5">
                  <form
                    onSubmit={handleChangePassword}
                    className="bg-white rounded-xl border border-slate-200 p-5 space-y-3.5 shadow-xs"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                        <KeyRound className="w-4 h-4 text-blue-600" />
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

                    <div className="relative">
                      <input
                        type={showCurrentPw ? 'text' : 'password'}
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="Current password (optional for Google accounts)"
                        className="w-full pl-3 pr-10 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrentPw((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                        aria-label={showCurrentPw ? 'Hide current password' : 'Show current password'}
                      >
                        {showCurrentPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        type={showNewPw ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="New password (8+ chars, 1 uppercase, 1 number)"
                        className="w-full pl-3 pr-10 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPw((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                        aria-label={showNewPw ? 'Hide new password' : 'Show new password'}
                      >
                        {showNewPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    <button
                      type="submit"
                      disabled={savingPassword}
                      className="btn-premium w-full py-2.5 px-4 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
                    >
                      {savingPassword ? 'Updating...' : 'Update Password'}
                    </button>
                  </form>

                  <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 shadow-xs">
                    <h3 className="text-sm font-semibold text-slate-900">Active Account Protections</h3>
                    <ul className="space-y-3 text-xs text-slate-600">
                      <li className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span>JWT Bearer session with automatic expiration &amp; HTTPS transport</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span>Project-level isolation (only your own scans and reports are accessible)</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span>Rate-limited scanning &amp; SSRF / Zip-Slip guardrails active</span>
                      </li>
                    </ul>
                    <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center justify-between">
                      <span className="font-semibold">Current Session Status</span>
                      <span className="font-semibold">Active · Protected</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: SUPPORT */}
            {activeTab === 'support' && (
              <div key="tab-support" className="space-y-5 animate-fade-in-up">
                <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
                  <h3 className="text-base font-semibold text-slate-900">Help &amp; Workspace Support</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Scanner documentation, upload limits, billing help, and copyable diagnostics.
                  </p>
                </div>

                <div className="grid md:grid-cols-2 gap-5">
                  <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 shadow-xs">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                      <HelpCircle className="w-4 h-4 text-blue-600" />
                      <span>Frequently Asked Questions</span>
                    </div>
                    <div className="space-y-3 text-xs text-slate-600">
                      <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                        <div className="font-semibold text-slate-900">Large Source ZIP Uploads</div>
                        <p className="mt-1">
                          Archives larger than 4.5 MB are automatically stripped of <code className="text-slate-800">node_modules/</code>, <code className="text-slate-800">.git/</code>, and media files in your browser before scanning.
                        </p>
                      </div>
                      <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                        <div className="font-semibold text-slate-900">Zero Code Execution</div>
                        <p className="mt-1">
                          Uploaded ZIPs are statically inspected for hardcoded secrets and dependency CVEs, then automatically deleted after completion.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 shadow-xs">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                      <LifeBuoy className="w-4 h-4 text-emerald-600" />
                      <span>Workspace Diagnostics</span>
                    </div>
                    <p className="text-xs text-slate-500">
                      Copy your workspace diagnostic details if you need assistance with scans or billing.
                    </p>
                    <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 font-mono text-[11px] text-slate-600 space-y-1">
                      <div>User ID: {currentUser?.id || 'N/A'}</div>
                      <div>Plan: {plan}</div>
                      <div>Projects: {projectCount} · Scans: {scanCount}</div>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyDiagnostics}
                      className="btn-premium w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
                    >
                      {copiedDiag ? (
                        <Check className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                      <span>{copiedDiag ? 'Diagnostics Copied!' : 'Copy Diagnostics'}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
