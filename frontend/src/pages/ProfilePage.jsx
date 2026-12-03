import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  User,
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
} from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import { authAPI, dashboardAPI, projectsAPI } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { formatDate, getScoreColor, extractErrorMessage } from '../utils/formatters';

export default function ProfilePage() {
  const { refreshProfile, logout } = useAuth();
  const navigate = useNavigate();

  const [profile, setProfile] = useState(null);
  const [summary, setSummary] = useState(null);
  const [projects, setProjects] = useState([]);
  const [copiedId, setCopiedId] = useState(false);

  // Edit Name state
  const [nameInput, setNameInput] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [nameMsg, setNameMsg] = useState({ type: '', text: '' });

  // Change Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [pwMsg, setPwMsg] = useState({ type: '', text: '' });

  useEffect(() => {
    Promise.all([authAPI.profile(), dashboardAPI.summary(), projectsAPI.list()])
      .then(([pRes, sRes, projRes]) => {
        setProfile(pRes.data.data);
        setNameInput(pRes.data.data?.user?.name || '');
        setSummary(sRes.data.data);
        setProjects(projRes.data.data || []);
      })
      .catch(() => {});
  }, []);

  const handleCopyId = () => {
    if (!profile?.user?.id) return;
    navigator.clipboard.writeText(profile.user.id);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 1800);
  };

  const handleUpdateName = async (e) => {
    e.preventDefault();
    setNameMsg({ type: '', text: '' });
    setSavingName(true);
    try {
      const res = await authAPI.updateProfile({ name: nameInput.trim() });
      setProfile((prev) => ({ ...prev, user: res.data.data.user }));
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

  return (
    <DashboardLayout
      title="Account Profile"
      subtitle="Manage your workspace identity, password, projects, and security settings"
      actions={
        <button
          onClick={handleLogout}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50"
        >
          <LogOut className="w-4 h-4 text-slate-500" />
          <span>Sign out</span>
        </button>
      }
    >
      <div className="space-y-6">
        <div className="grid lg:grid-cols-12 gap-6">
          {/* Left: Identity, Stats & Edit Display Name */}
          <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-full bg-slate-900 text-white flex items-center justify-center shrink-0">
                  <User className="w-7 h-7" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">
                    {profile?.user?.name || 'Loading...'}
                  </h2>
                  <p className="text-sm text-slate-500">{profile?.user?.email}</p>
                </div>
              </div>

              {profile?.user?.id && (
                <button
                  onClick={handleCopyId}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-mono text-slate-600"
                  title="Copy User ID"
                >
                  {copiedId ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>ID: {profile.user.id.slice(0, 8)}…</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
                <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                  <Shield className="w-3.5 h-3.5" />
                  <span>Role</span>
                </div>
                <div className="mt-1 font-semibold text-slate-900">{profile?.user?.role || 'USER'}</div>
              </div>

              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-xs text-slate-500 font-medium">Projects</div>
                <div className="mt-1 font-semibold text-slate-900 tabular-nums">
                  {profile?.stats?.projectCount ?? 0}
                </div>
              </div>

              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-xs text-slate-500 font-medium">Total Scans</div>
                <div className="mt-1 font-semibold text-slate-900 tabular-nums">
                  {profile?.stats?.scanCount ?? 0}
                </div>
              </div>

              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-xs text-slate-500 font-medium">Latest Score</div>
                <div className={`mt-1 font-semibold tabular-nums ${getScoreColor(summary?.latestSecurityScore)}`}>
                  {summary?.latestSecurityScore !== null && summary?.latestSecurityScore !== undefined
                    ? `${summary.latestSecurityScore}/100`
                    : '—'}
                </div>
              </div>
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
                  className="flex-1 px-3.5 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <button
                  type="submit"
                  disabled={savingName}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  <span>{savingName ? 'Saving...' : 'Save'}</span>
                </button>
              </div>
            </form>

            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Calendar className="w-3.5 h-3.5" />
              <span>Member since {formatDate(profile?.user?.createdAt)}</span>
            </div>
          </div>

          {/* Right: Password Settings, Protections & Quick Shortcuts */}
          <div className="lg:col-span-5 space-y-5">
            <form
              onSubmit={handleChangePassword}
              className="bg-white rounded-xl border border-slate-200 p-5 space-y-3.5"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <KeyRound className="w-4 h-4 text-slate-600" />
                <span>Update / Set Password</span>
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
                className="w-full py-2 px-4 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
              >
                {savingPassword ? 'Updating...' : 'Update Password'}
              </button>
            </form>

            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">Active Account Protections</h3>
              <ul className="space-y-2 text-xs text-slate-600">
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

            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">Quick Navigation</h3>
              <div className="grid grid-cols-3 gap-2.5">
                <Link
                  to="/scans/new"
                  className="p-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-center text-xs font-medium text-slate-700 flex flex-col items-center gap-1.5"
                >
                  <ScanSearch className="w-4 h-4 text-slate-600" />
                  <span>New Scan</span>
                </Link>
                <Link
                  to="/scans/history"
                  className="p-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-center text-xs font-medium text-slate-700 flex flex-col items-center gap-1.5"
                >
                  <History className="w-4 h-4 text-slate-600" />
                  <span>History</span>
                </Link>
                <Link
                  to="/reports"
                  className="p-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-center text-xs font-medium text-slate-700 flex flex-col items-center gap-1.5"
                >
                  <FileText className="w-4 h-4 text-slate-600" />
                  <span>Reports</span>
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom: My Projects Table */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FolderKanban className="w-4 h-4 text-slate-600" />
              <h3 className="text-sm font-semibold text-slate-900">Your Projects</h3>
            </div>
            <Link to="/scans/new" className="text-xs font-semibold text-blue-600 hover:text-blue-700">
              + New Project Scan
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3 font-medium">Project Name</th>
                  <th className="px-5 py-3 font-medium">Target</th>
                  <th className="px-5 py-3 font-medium">Scans</th>
                  <th className="px-5 py-3 font-medium">Latest Score</th>
                  <th className="px-5 py-3 font-medium">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {projects.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-8 text-center text-slate-500">
                      No projects yet. Start your first scan to create a project.
                    </td>
                  </tr>
                ) : (
                  projects.map((p) => {
                    const latest = p.scans?.[0];
                    return (
                      <tr key={p.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3 font-medium text-slate-900">{p.projectName}</td>
                        <td className="px-5 py-3 text-xs text-slate-500 truncate max-w-xs">
                          {p.targetUrl || 'Source Code ZIP'}
                        </td>
                        <td className="px-5 py-3 text-slate-700 tabular-nums">{p._count?.scans ?? 0}</td>
                        <td className={`px-5 py-3 font-semibold tabular-nums ${getScoreColor(latest?.securityScore)}`}>
                          {latest?.securityScore !== null && latest?.securityScore !== undefined
                            ? `${latest.securityScore}/100`
                            : '—'}
                        </td>
                        <td className="px-5 py-3 text-xs text-slate-500">{formatDate(p.createdAt)}</td>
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
