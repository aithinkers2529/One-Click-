import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authAPI } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('secscan_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(() => {
    const hasToken = Boolean(localStorage.getItem('secscan_token'));
    const hasCachedUser = Boolean(localStorage.getItem('secscan_user'));
    return hasToken && !hasCachedUser;
  });

  const refreshProfile = useCallback(async () => {
    const token = localStorage.getItem('secscan_token');
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const res = await authAPI.profile();
      setUser(res.data.data.user);
      localStorage.setItem('secscan_user', JSON.stringify(res.data.data.user));
    } catch {
      localStorage.removeItem('secscan_token');
      localStorage.removeItem('secscan_user');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const loginSuccess = (userData, token) => {
    localStorage.setItem('secscan_token', token);
    localStorage.setItem('secscan_user', JSON.stringify(userData));
    setUser(userData);
  };

  const logout = () => {
    localStorage.removeItem('secscan_token');
    localStorage.removeItem('secscan_user');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, loginSuccess, logout, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
