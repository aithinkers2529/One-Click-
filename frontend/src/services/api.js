import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('secscan_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const currentPath = window.location.pathname;
      if (!['/login', '/register', '/'].includes(currentPath)) {
        localStorage.removeItem('secscan_token');
        localStorage.removeItem('secscan_user');
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  register: (payload) => api.post('/auth/register', payload),
  login: (payload) => api.post('/auth/login', payload),
  profile: () => api.get('/auth/profile'),
  updateProfile: (payload) => api.patch('/auth/profile', payload),
  changePassword: (payload) => api.patch('/auth/password', payload),
};

export const dashboardAPI = {
  summary: () => api.get('/dashboard/summary'),
  activity: () => api.get('/dashboard/activity'),
};

export const projectsAPI = {
  list: () => api.get('/projects'),
  create: (payload) => api.post('/projects', payload),
  get: (id) => api.get(`/projects/${id}`),
};

export const scansAPI = {
  startUrl: (payload) => api.post('/scans/url', payload),
  startZip: (formData) =>
    api.post('/scans/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 120000,
    }),
  list: () => api.get('/scans'),
  get: (id) => api.get(`/scans/${id}`),
  status: (id) => api.get(`/scans/${id}/status`),
  vulnerabilities: (id, severity) =>
    api.get(`/scans/${id}/vulnerabilities`, { params: severity ? { severity } : {} }),
  downloadReport: (id) => api.get(`/scans/${id}/report`, { responseType: 'blob' }),
};

export const vulnerabilitiesAPI = {
  get: (id) => api.get(`/vulnerabilities/${id}`),
};

export const adminAPI = {
  users: () => api.get('/admin/users'),
  updateUserRole: (id, role) => api.patch(`/admin/users/${id}/role`, { role }),
  scans: () => api.get('/admin/scans'),
  systemStatus: () => api.get('/admin/system-status'),
};

export const billingAPI = {
  status: () => api.get('/billing/status'),
  createCashfreeOrder: () => api.post('/billing/cashfree/order'),
  verifyCashfreeOrder: (orderId) => api.post('/billing/cashfree/verify', { orderId }),
  createRazorpayOrder: () => api.post('/billing/razorpay/order'),
  verifyRazorpayPayment: (payload) => api.post('/billing/razorpay/verify', payload),
  checkout: () => api.post('/billing/checkout'),
  activateDemo: () => api.post('/billing/activate-demo'),
};

export default api;
