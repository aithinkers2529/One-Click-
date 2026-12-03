import { useEffect, useState } from 'react';
import { User, Shield, Calendar } from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import { authAPI } from '../services/api';
import { formatDate } from '../utils/formatters';

export default function ProfilePage() {
  const [profile, setProfile] = useState(null);

  useEffect(() => {
    authAPI.profile().then((res) => setProfile(res.data.data)).catch(() => {});
  }, []);

  return (
    <DashboardLayout title="Account Profile" subtitle="Manage your security workspace identity">
      <div className="max-w-2xl bg-white rounded-xl border border-slate-200 p-6 space-y-6">
        <div className="flex items-center gap-4 border-b border-slate-100 pb-5">
          <div className="w-14 h-14 rounded-full bg-slate-900 text-white flex items-center justify-center">
            <User className="w-7 h-7" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-slate-900">{profile?.user?.name || 'Loading...'}</h2>
            <p className="text-sm text-slate-500">{profile?.user?.email}</p>
          </div>
        </div>

        <div className="grid sm:grid-cols-3 gap-4 text-sm">
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
            <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
              <Shield className="w-3.5 h-3.5" />
              <span>Role</span>
            </div>
            <div className="mt-1 font-semibold text-slate-900">{profile?.user?.role || 'USER'}</div>
          </div>

          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
            <div className="text-xs text-slate-500 font-medium">Projects</div>
            <div className="mt-1 font-semibold text-slate-900">{profile?.stats?.projectCount ?? 0}</div>
          </div>

          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
            <div className="text-xs text-slate-500 font-medium">Total Scans</div>
            <div className="mt-1 font-semibold text-slate-900">{profile?.stats?.scanCount ?? 0}</div>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-500 pt-2">
          <Calendar className="w-3.5 h-3.5" />
          <span>Member since {formatDate(profile?.user?.createdAt)}</span>
        </div>
      </div>
    </DashboardLayout>
  );
}
