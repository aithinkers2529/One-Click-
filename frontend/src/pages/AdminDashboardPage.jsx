import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Activity,
  Server,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Search,
  ArrowUpRight,
  Crown,
} from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import StatusBadge from '../components/StatusBadge';
import { adminAPI } from '../services/api';
import { formatDate, extractErrorMessage } from '../utils/formatters';
import { readSwrCache, writeSwrCache } from '../utils/swrCache';

export default function AdminDashboardPage() {
  const cachedAdmin = readSwrCache('secscan_admin_cache');

  const [users, setUsers] = useState(cachedAdmin?.users || []);
  const [scans, setScans] = useState(cachedAdmin?.scans || []);
  const [system, setSystem] = useState(cachedAdmin?.system || null);
  const [userSearch, setUserSearch] = useState('');
  const [loading, setLoading] = useState(!cachedAdmin);
  const [error, setError] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    const results = await Promise.allSettled([
      adminAPI.users(),
      adminAPI.scans(),
      adminAPI.systemStatus(),
    ]);
    const [uRes, sRes, sysRes] = results;

    const nextUsers = uRes.status === 'fulfilled' ? uRes.value.data.data || [] : users;
    const nextScans = sRes.status === 'fulfilled' ? sRes.value.data.data || [] : scans;
    const nextSystem = sysRes.status === 'fulfilled' ? sysRes.value.data.data : system;

    if (uRes.status === 'fulfilled') setUsers(nextUsers);
    if (sRes.status === 'fulfilled') setScans(nextScans);
    if (sysRes.status === 'fulfilled') setSystem(nextSystem);

    if (results.every((r) => r.status === 'rejected')) {
      const firstErr = results[0]?.reason;
      setError(extractErrorMessage(firstErr, 'Failed to load admin console.'));
    } else {
      writeSwrCache('secscan_admin_cache', {
        users: nextUsers,
        scans: nextScans,
        system: nextSystem,
      });
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleRoleChange = async (userId, newRole) => {
    try {
      await adminAPI.updateUserRole(userId, newRole);
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, role: newRole } : u)));
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update user role.'));
    }
  };

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) => u.name?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q)
    );
  }, [users, userSearch]);

  const failedScans = scans.filter((s) => s.status === 'FAILED');

  return (
    <DashboardLayout
      title="Admin Console"
      subtitle="Platform-wide user management, scan activity, and scanner health"
      actions={
        <button
          onClick={loadAll}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 disabled:opacity-60 transition-colors"
        >
          <RefreshCw className={`w-4 h-4 text-slate-500 ${loading ? 'animate-spin' : ''}`} />
          <span>{loading ? 'Syncing...' : 'Refresh'}</span>
        </button>
      }
    >
      {error && (
        <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm animate-shake">
          {error}
        </div>
      )}

      <div className="space-y-6">
        {/* System Health Overview */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="card-interactive animate-fade-in-up stagger-1 bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase tracking-wider">
              <span>Total Users</span>
              <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                <Users className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
              {system?.counts?.totalUsers ?? users.length}
            </div>
          </div>

          <div className="card-interactive animate-fade-in-up stagger-2 bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase tracking-wider">
              <span>Total Scans</span>
              <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <Activity className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
              {system?.counts?.totalScans ?? scans.length}
            </div>
          </div>

          <div className="card-interactive animate-fade-in-up stagger-3 bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase tracking-wider">
              <span>Failed Scans</span>
              <div className="w-8 h-8 rounded-lg bg-red-50 text-red-600 flex items-center justify-center">
                <AlertTriangle className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2 text-2xl font-bold text-red-600 tabular-nums">
              {system?.counts?.failedScans ?? failedScans.length}
            </div>
          </div>

          <div className="card-interactive animate-fade-in-up stagger-4 bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase tracking-wider">
              <span>Database Latency</span>
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Server className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2 text-2xl font-bold text-emerald-600 tabular-nums">
              {system?.database?.latencyMs ?? '—'} ms
            </div>
          </div>
        </div>

        {/* Scanner Availability */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs animate-fade-in-up stagger-2">
          <h2 className="text-sm font-semibold text-slate-900 mb-4">Security Engine Health</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            {Object.keys(system?.scanners || {}).length === 0 ? (
              <div className="col-span-full text-slate-500 py-2">
                {loading ? 'Checking security engine health…' : 'No scanner status data returned.'}
              </div>
            ) : (
              Object.entries(system?.scanners || {}).map(([key, info]) => (
                <div
                  key={key}
                  className="card-interactive p-3 rounded-xl border border-slate-200 bg-slate-50 flex items-start gap-2.5"
                >
                  {info.available ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="font-semibold text-slate-900">{key}</div>
                    <div className="text-slate-500 mt-0.5">
                      {info.available
                        ? `Active (${info.version || info.mode || 'configured'})`
                        : `Fallback: ${info.fallback || 'Not configured'}`}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* User Management */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs animate-fade-in-up stagger-3">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-slate-900">
              User Management ({filteredUsers.length})
            </h2>
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search users by name or email..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-500 text-xs uppercase border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3 font-medium">Name</th>
                  <th className="px-5 py-3 font-medium">Email</th>
                  <th className="px-5 py-3 font-medium">Plan</th>
                  <th className="px-5 py-3 font-medium">Projects</th>
                  <th className="px-5 py-3 font-medium">Role</th>
                  <th className="px-5 py-3 font-medium">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-slate-500 text-xs">
                      {loading ? 'Loading users…' : 'No matching users found.'}
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((u, idx) => (
                    <tr
                      key={u.id}
                      style={{ animationDelay: `${Math.min(idx * 40, 260)}ms` }}
                      className="animate-slide-in hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="px-5 py-3 font-medium text-slate-900">{u.name}</td>
                      <td className="px-5 py-3 text-slate-600">{u.email}</td>
                      <td className="px-5 py-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                            u.plan === 'PRO'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-slate-100 text-slate-600 border-slate-200'
                          }`}
                        >
                          {u.plan === 'PRO' && <Crown className="w-3 h-3 text-emerald-600" />}
                          {u.plan || 'FREE'}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-slate-600 tabular-nums">{u._count?.projects ?? 0}</td>
                      <td className="px-5 py-3">
                        <select
                          value={u.role}
                          onChange={(e) => handleRoleChange(u.id, e.target.value)}
                          className="px-2.5 py-1 rounded-lg border border-slate-300 text-xs font-semibold bg-white"
                        >
                          <option value="USER">USER</option>
                          <option value="ADMIN">ADMIN</option>
                        </select>
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-500">{formatDate(u.createdAt)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent & Failed Scans Monitoring */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs animate-fade-in-up stagger-4">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Platform Scan Activity ({failedScans.length} failed)
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-500 text-xs uppercase border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3 font-medium">Project</th>
                  <th className="px-5 py-3 font-medium">Owner</th>
                  <th className="px-5 py-3 font-medium">Type</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Date</th>
                  <th className="px-5 py-3 font-medium text-right">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scans.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-slate-500 text-xs">
                      {loading ? 'Loading scan activity…' : 'No platform scans recorded yet.'}
                    </td>
                  </tr>
                ) : (
                  scans.slice(0, 20).map((s, idx) => (
                    <tr
                      key={s.id}
                      style={{ animationDelay: `${Math.min(idx * 40, 260)}ms` }}
                      className="animate-slide-in hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="px-5 py-3 font-medium text-slate-900">{s.project?.projectName}</td>
                      <td className="px-5 py-3 text-xs text-slate-600">{s.project?.user?.email}</td>
                      <td className="px-5 py-3 text-slate-600">{s.scanType}</td>
                      <td className="px-5 py-3">
                        <StatusBadge status={s.status} />
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-500">{formatDate(s.startedAt)}</td>
                      <td className="px-5 py-3 text-right">
                        <Link
                          to={`/scans/${s.id}/results`}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
                        >
                          <span>View</span>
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
    </DashboardLayout>
  );
}
