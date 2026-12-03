import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { AuthProvider } from './hooks/useAuth';
import ProtectedRoute from './components/ProtectedRoute';

import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';

const AuthCallbackPage = lazy(() => import('./pages/AuthCallbackPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const NewScanPage = lazy(() => import('./pages/NewScanPage'));
const ScanProgressPage = lazy(() => import('./pages/ScanProgressPage'));
const ScanResultsPage = lazy(() => import('./pages/ScanResultsPage'));
const VulnerabilityDetailsPage = lazy(() => import('./pages/VulnerabilityDetailsPage'));
const ScanHistoryPage = lazy(() => import('./pages/ScanHistoryPage'));
const ReportsPage = lazy(() => import('./pages/ReportsPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const AdminDashboardPage = lazy(() => import('./pages/AdminDashboardPage'));
const UpgradePage = lazy(() => import('./pages/UpgradePage'));

function PageLoader() {
  return (
    <div className="min-h-screen bg-[#F6F8FA] flex flex-col items-center justify-center gap-3">
      <div className="w-11 h-11 rounded-xl bg-[#0F172A] text-white flex items-center justify-center shadow-md animate-pulse">
        <ShieldCheck className="w-5 h-5 text-blue-400" />
      </div>
      <div className="text-xs font-medium text-slate-500 tracking-wide">
        Loading workspace…
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/auth/callback" element={<AuthCallbackPage />} />

            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <DashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/scans/new"
              element={
                <ProtectedRoute>
                  <NewScanPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/scans/history"
              element={
                <ProtectedRoute>
                  <ScanHistoryPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/scans/:id/progress"
              element={
                <ProtectedRoute>
                  <ScanProgressPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/scans/:id/results"
              element={
                <ProtectedRoute>
                  <ScanResultsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/vulnerabilities/:id"
              element={
                <ProtectedRoute>
                  <VulnerabilityDetailsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/reports"
              element={
                <ProtectedRoute>
                  <ReportsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/upgrade"
              element={
                <ProtectedRoute>
                  <UpgradePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin"
              element={
                <ProtectedRoute adminOnly>
                  <AdminDashboardPage />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  );
}
