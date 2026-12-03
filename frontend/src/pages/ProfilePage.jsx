import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { User, Shield, Calendar, CheckCircle2, ScanSearch, FileText, History } from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import { authAPI, dashboardAPI } from '../services/api';
import { formatDate, getScoreColor } from '../utils/formatters';

export default function ProfilePage() {
  const [profile, setProfile] = useState(null);
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    Promise.all([authAPI.profile(), dashboardAPI.summary()])
      .then(([pRes, sRes]) => {
        setProfile(pRes.data.data);
        setSummary(sRes.data.data);
      })
      .catch(() => {});
  }, []);

  return (
    <DashboardLayout
      title="Account Profile"
      subtitle="Manage your security workspace identity, role permissions, and activity summary"
    >
      <div className="grid lg:grid-cols-12 gap-6">
        {/* Left: User Identity & Workspace Stats */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-6 space-y-6">
          <div className="flex items-center gap-4 border-b border-slate-100 pb-5">
            <div className="w-14 h-14 rounded-full bg-slate-900 text-white flex items-center justify-center">
              <User className="w-7 h-7" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                {profile?.user?.name || 'Loading...'}
              </h2>
              <p className="text-sm text-slate-500">{profile?.user?.email}</p>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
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

          <div className="flex items-center gap-2 text-xs text-slate-500 pt-2">
            <Calendar className="w-3.5 h-3.5" />
            <span>Member since {formatDate(profile?.user?.createdAt)}</span>
          </div>
        </div>

        {/* Right: Security Controls & Quick Shortcuts */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white rounded-xl border border-slate-200 p-5">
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
    </DashboardLayout>
  );
}
