import { useState, useRef, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  LayoutDashboard,
  ScanSearch,
  History,
  FileText,
  User,
  ShieldAlert,
  LogOut,
  Menu,
  X,
  Crown,
  ChevronDown,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { prefetchCoreRoutes, prefetchRoute } from '../utils/routePrefetch';

export default function DashboardLayout({ children, title, subtitle, actions }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [loggingOutDone, setLoggingOutDone] = useState(false);
  const menuRef = useRef(null);

  const navItems = [
    { to: '/dashboard', label: 'Overview', icon: LayoutDashboard },
    { to: '/scans/new', label: 'New Scan', icon: ScanSearch },
    { to: '/scans/history', label: 'History', icon: History },
    { to: '/reports', label: 'Reports', icon: FileText },
    { to: '/profile', label: 'Profile', icon: User },
  ];

  if (user?.role === 'ADMIN') {
    navItems.push({ to: '/admin', label: 'Admin', icon: ShieldAlert });
  }

  const initials = (user?.name || user?.email || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  useEffect(() => {
    prefetchCoreRoutes();
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const openLogoutConfirm = () => {
    setUserMenuOpen(false);
    setMobileOpen(false);
    setLogoutModalOpen(true);
  };

  const confirmLogout = () => {
    setLoggingOutDone(true);
    setTimeout(() => {
      logout();
      navigate('/login');
    }, 550);
  };

  const isPro = user?.plan === 'PRO' || user?.role === 'ADMIN';

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FA] text-slate-900">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200/90">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          {/* Brand */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors"
              aria-label="Toggle navigation"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            <NavLink to="/dashboard" className="flex items-center gap-2.5 shrink-0 group">
              <div className="w-8 h-8 rounded-lg bg-[#0F172A] text-white flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform">
                <ShieldCheck className="w-4 h-4 text-blue-400" />
              </div>
              <div className="hidden sm:block">
                <div className="text-sm font-semibold text-slate-900 leading-none">
                  Pre-Deploy Scanner
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">Scan. Secure. Deploy.</div>
              </div>
            </NavLink>

            <div className="hidden lg:block h-5 w-px bg-slate-200 mx-2" />

            {/* Desktop Horizontal Nav Pills */}
            <nav className="hidden lg:flex items-center gap-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onMouseEnter={() => prefetchRoute(item.to)}
                    onFocus={() => prefetchRoute(item.to)}
                    className={({ isActive }) =>
                      `inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-all duration-150 ${
                        isActive
                          ? 'bg-slate-900 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 hover:-translate-y-0.5'
                      }`
                    }
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </div>

          {/* Right Status + User Menu */}
          <div className="flex items-center gap-3 shrink-0">
            <NavLink
              to="/upgrade"
              className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold transition-all ${
                isPro
                  ? 'bg-emerald-50 hover:bg-emerald-100 border-emerald-200 text-emerald-700'
                  : 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700'
              }`}
            >
              {isPro ? <Crown className="w-3 h-3 text-emerald-600" /> : <Sparkles className="w-3 h-3 text-blue-600" />}
              <span>{isPro ? 'PRO PLAN' : 'FREE (2 Scans) · Upgrade'}</span>
            </NavLink>

            <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200/80 text-[11px] font-medium text-emerald-700">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
              <span>Scanners Ready</span>
            </div>

            {/* User Dropdown */}
            <div className="relative pl-2 border-l border-slate-200 flex items-center gap-1.5" ref={menuRef}>
              <button
                onClick={() => setUserMenuOpen((v) => !v)}
                className="flex items-center gap-2.5 px-2 py-1 rounded-xl hover:bg-slate-100 transition-colors"
                aria-expanded={userMenuOpen}
                aria-label="Open account menu"
              >
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-slate-900 to-blue-900 text-white text-xs font-semibold flex items-center justify-center shadow-xs">
                  {initials}
                </div>
                <div className="hidden md:block text-left leading-tight">
                  <div className="text-xs font-semibold text-slate-900 max-w-[130px] truncate">
                    {user?.name || 'Workspace User'}
                  </div>
                  <div className="text-[10px] font-medium text-slate-500 uppercase tracking-wide">
                    {user?.role || 'USER'}
                  </div>
                </div>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
                    userMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <button
                onClick={openLogoutConfirm}
                title="Sign out"
                className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors"
                aria-label="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>

              {userMenuOpen && (
                <div className="absolute right-0 top-12 w-60 bg-white rounded-xl border border-slate-200 shadow-xl shadow-slate-200/70 py-2 z-40 animate-scale-in origin-top-right">
                  <div className="px-3.5 py-2.5 border-b border-slate-100">
                    <div className="text-xs font-semibold text-slate-900 truncate">{user?.name}</div>
                    <div className="text-[11px] text-slate-500 truncate">{user?.email}</div>
                  </div>
                  <div className="py-1">
                    <NavLink
                      to="/profile"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <User className="w-3.5 h-3.5 text-slate-500" />
                      <span>Account Profile</span>
                    </NavLink>
                    <NavLink
                      to="/scans/history"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <History className="w-3.5 h-3.5 text-slate-500" />
                      <span>Scan History</span>
                    </NavLink>
                    <NavLink
                      to="/reports"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <FileText className="w-3.5 h-3.5 text-slate-500" />
                      <span>PDF &amp; JSON Reports</span>
                    </NavLink>
                    <NavLink
                      to="/upgrade"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Crown className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{isPro ? 'Pro Membership Active' : 'Upgrade to Pro (₹19)'}</span>
                    </NavLink>
                  </div>
                  <div className="pt-1 border-t border-slate-100">
                    <button
                      onClick={openLogoutConfirm}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Mobile Nav Dropdown */}
        {mobileOpen && (
          <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1 animate-fade-in-up">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium ${
                      isActive ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                    }`
                  }
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
            <button
              onClick={openLogoutConfirm}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-red-600 hover:bg-red-50"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign out</span>
            </button>
          </div>
        )}
      </header>

      {/* Page Subheader */}
      <div className="bg-white border-b border-slate-200/80">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-8 py-5 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight truncate">
              {title}
            </h1>
            {subtitle && <p className="text-sm text-slate-500 mt-0.5 truncate">{subtitle}</p>}
          </div>
          {actions && <div className="flex items-center gap-2.5 shrink-0">{actions}</div>}
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 max-w-[1360px] w-full mx-auto px-4 sm:px-8 py-7 animate-fade-in-up">
        {children}
      </main>

      {/* Animated Logout Confirmation Modal */}
      {logoutModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-white rounded-2xl border border-slate-200 p-6 shadow-2xl animate-scale-in">
            {loggingOutDone ? (
              <div className="py-6 text-center space-y-3 animate-success-pop">
                <div className="w-12 h-12 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div className="text-base font-semibold text-slate-900">Signed out safely</div>
                <p className="text-xs text-slate-500">Redirecting to login screen…</p>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-red-50 border border-red-200 text-red-600 flex items-center justify-center shrink-0">
                    <LogOut className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      Sign out of workspace?
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Your scan history and reports remain safely saved.
                    </p>
                  </div>
                </div>
                <div className="mt-6 flex items-center justify-end gap-2.5">
                  <button
                    onClick={() => setLogoutModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 transition-colors"
                  >
                    Stay Signed In
                  </button>
                  <button
                    onClick={confirmLogout}
                    className="btn-premium px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
                  >
                    Sign Out
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
