import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, Activity, Server, AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import StatusBadge from '../components/StatusBadge';
import { adminAPI } from '../services/api';
import { formatDate, extractErrorMessage } from '../utils/formatters';

export default function AdminDashboardPage() {
  const [users, setUsers] = useState([]);
  const [scans, setScans] = useState([]);
  const [system, setSystem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadAll() {
    try {
      const [uRes, sRes, sysRes] = await Promise.all([
        adminAPI.users(),
        adminAPI.scans(),
        adminAPI.systemStatus(),
      ]);
      setUsers(uRes.data.data);
      setScans(sRes.data.data);
      setSystem(sysRes.data.data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load admin console.'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  const handleRoleChange = async (userId, newRole) => {
    try {
      await adminAPI.updateUserRole(userId, newRole);
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, role: newRole } : u)));
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update user role.'));
    }
  };

  const failedScans = scans.filter((s) => s.status === 'FAILED');

  return (
    <DashboardLayout
      title="Admin Console"
      subtitle="Platform-wide user management, scan activity, and scanner health"
    >
      {error && (
        <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <div className="h-48 rounded-xl bg-white border border-slate-200 animate-pulse" />
      ) : (
        <div className="space-y-6">
          {/* System Health Overview */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500 uppercase">
                <span>Total Users</span>
                <Users className="w-4 h-4 text-slate-400" />
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900">{system?.counts?.totalUsers ?? 0}</div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500 uppercase">
                <span>Total Scans</span>
                <Activity className="w-4 h-4 text-slate-400" />
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900">{system?.counts?.totalScans ?? 0}</div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500 uppercase">
                <span>Failed Scans</span>
                <AlertTriangle className="w-4 h-4 text-red-500" />
              </div>
              <div className="mt-2 text-2xl font-bold text-red-600">{system?.counts?.failedScans ?? 0}</div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500 uppercase">
                <span>Database Latency</span>
                <Server className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="mt-2 text-2xl font-bold text-emerald-600">
                {system?.database?.latencyMs ?? '—'} ms
              </div>
            </div>
          </div>

          {/* Scanner Availability */}
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h2 className="text-sm font-semibold text-slate-900 mb-4">Security Engine Health</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              {Object.entries(system?.scanners || {}).map(([key, info]) => (
                <div key={key} className="p-3 rounded-lg border border-slate-200 bg-slate-50 flex items-start gap-2.5">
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
              ))}
            </div>
          </div>

          {/* User Management */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">User Management</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-slate-500 text-xs uppercase border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3 font-medium">Name</th>
                    <th className="px-5 py-3 font-medium">Email</th>
                    <th className="px-5 py-3 font-medium">Projects</th>
                    <th className="px-5 py-3 font-medium">Role</th>
                    <th className="px-5 py-3 font-medium">Joined</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="px-5 py-3 font-medium text-slate-900">{u.name}</td>
                      <td className="px-5 py-3 text-slate-600">{u.email}</td>
                      <td className="px-5 py-3 text-slate-600">{u._count?.projects ?? 0}</td>
                      <td className="px-5 py-3">
                        <select
                          value={u.role}
                          onChange={(e) => handleRoleChange(u.id, e.target.value)}
                          className="px-2.5 py-1 rounded border border-slate-300 text-xs font-semibold bg-white"
                        >
                          <option value="USER">USER</option>
                          <option value="ADMIN">ADMIN</option>
                        </select>
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-500">{formatDate(u.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Recent & Failed Scans Monitoring */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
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
                  {scans.slice(0, 20).map((s) => (
                    <tr key={s.id}>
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
                          className="text-xs font-semibold text-blue-600 hover:text-blue-700"
                        >
                          View
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
