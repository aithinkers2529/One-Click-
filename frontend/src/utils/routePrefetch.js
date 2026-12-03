const routeLoaders = {
  '/dashboard': () => import('../pages/DashboardPage'),
  '/scans/new': () => import('../pages/NewScanPage'),
  '/scans/history': () => import('../pages/ScanHistoryPage'),
  '/reports': () => import('../pages/ReportsPage'),
  '/profile': () => import('../pages/ProfilePage'),
  '/upgrade': () => import('../pages/UpgradePage'),
  '/admin': () => import('../pages/AdminDashboardPage'),
};

const prefetched = new Set();

export function prefetchRoute(path) {
  const loader = routeLoaders[path];
  if (!loader || prefetched.has(path)) return;
  prefetched.add(path);
  loader().catch(() => {
    prefetched.delete(path);
  });
}

export function prefetchCoreRoutes() {
  const paths = ['/dashboard', '/scans/new', '/scans/history', '/reports', '/profile', '/upgrade'];
  const run = () => {
    paths.forEach((p, idx) => {
      setTimeout(() => prefetchRoute(p), idx * 120);
    });
  };
  if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
    window.requestIdleCallback(run, { timeout: 1500 });
  } else {
    setTimeout(run, 500);
  }
}
