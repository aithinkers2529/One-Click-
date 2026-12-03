import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

export default function AuthCallbackPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { refreshProfile } = useAuth();

  useEffect(() => {
    const token = searchParams.get('token');
    if (!token) {
      navigate('/login?oauth_error=Missing+authentication+token', { replace: true });
      return;
    }

    localStorage.setItem('secscan_token', token);
    refreshProfile().then(() => {
      navigate('/dashboard', { replace: true });
    });
  }, [searchParams, navigate, refreshProfile]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 gap-3">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-blue-600" />
      <p className="text-sm text-slate-600">Completing Google sign-in...</p>
    </div>
  );
}
