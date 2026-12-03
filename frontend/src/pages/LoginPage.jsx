import { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ShieldCheck,
  AlertCircle,
  Eye,
  EyeOff,
  CheckCircle2,
  Lock,
  Sparkles,
  ArrowRight,
  Loader2,
} from 'lucide-react';
import { authAPI } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { extractErrorMessage } from '../utils/formatters';
import GoogleAuthButton from '../components/GoogleAuthButton';

export default function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { loginSuccess } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [signedInUser, setSignedInUser] = useState(null);

  useEffect(() => {
    const oauthError = searchParams.get('oauth_error');
    if (oauthError) setError(oauthError);
  }, [searchParams]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await authAPI.login({ email, password });
      const { user, token } = res.data.data;
      setSignedInUser(user);
      loginSuccess(user, token);
      setTimeout(() => navigate('/dashboard'), 650);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to sign in.'));
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 bg-grid-subtle flex items-center justify-center p-4 sm:p-6 lg:p-8">
      <div className="w-full max-w-5xl grid lg:grid-cols-12 bg-white rounded-2xl border border-slate-200/90 shadow-xl shadow-slate-200/60 overflow-hidden animate-scale-in">
        {/* Left Showcase Panel */}
        <div className="hidden lg:flex lg:col-span-5 bg-[#0F172A] text-white p-8 flex-col justify-between relative overflow-hidden">
          <div className="absolute -top-24 -right-24 w-64 h-64 rounded-full bg-blue-600/20 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -left-24 w-64 h-64 rounded-full bg-emerald-500/15 blur-3xl pointer-events-none" />

          <div className="relative z-10">
            <Link to="/" className="inline-flex items-center gap-2.5 text-white">
              <div className="w-9 h-9 rounded-xl bg-blue-600/20 border border-blue-400/30 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5 text-blue-400" />
              </div>
              <div>
                <div className="font-semibold text-base leading-none">Pre-Deploy Scanner</div>
                <div className="text-[11px] text-slate-400 mt-1">Scan. Secure. Deploy.</div>
              </div>
            </Link>

            <h1 className="mt-10 text-2xl font-bold tracking-tight leading-snug">
              Ship with verified pre-deployment security.
            </h1>
            <p className="mt-3 text-sm text-slate-300 leading-relaxed">
              Audit live staging URLs, TLS certificates, HTTP headers, hardcoded secrets, and dependency CVEs in one click.
            </p>
          </div>

          {/* Floating Preview Card */}
          <div className="relative z-10 my-8 rounded-xl bg-slate-900/90 border border-slate-700/80 p-4 animate-float shadow-lg">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
                Release Readiness Gate
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[11px] font-semibold">
                <CheckCircle2 className="w-3 h-3" />
                PASS · 94/100
              </span>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-[11px]">
              <div className="p-2 rounded-lg bg-slate-800/80 border border-slate-700/60">
                <div className="text-slate-400">TLS / SSL</div>
                <div className="font-semibold text-emerald-400 mt-0.5">TLS 1.3</div>
              </div>
              <div className="p-2 rounded-lg bg-slate-800/80 border border-slate-700/60">
                <div className="text-slate-400">Secrets</div>
                <div className="font-semibold text-emerald-400 mt-0.5">0 Leaked</div>
              </div>
              <div className="p-2 rounded-lg bg-slate-800/80 border border-slate-700/60">
                <div className="text-slate-400">Headers</div>
                <div className="font-semibold text-blue-400 mt-0.5">6/6 Set</div>
              </div>
            </div>
          </div>

          <div className="relative z-10 flex items-center gap-2 text-xs text-slate-400">
            <Lock className="w-3.5 h-3.5 text-emerald-400" />
            <span>Zero code execution · Automatic temp cleanup</span>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center relative">
          {signedInUser ? (
            <div className="py-16 text-center space-y-4 animate-success-pop">
              <div className="w-16 h-16 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  Welcome back{signedInUser.name ? `, ${signedInUser.name}` : ''}!
                </h2>
                <p className="text-sm text-slate-500 mt-1">
                  Launching your security workspace…
                </p>
              </div>
            </div>
          ) : (
            <div className="max-w-md w-full mx-auto animate-fade-in-up">
              <div className="lg:hidden mb-6 text-center">
                <Link to="/" className="inline-flex items-center gap-2 text-slate-900">
                  <div className="p-2 rounded-lg bg-slate-900 text-white">
                    <ShieldCheck className="w-5 h-5 text-blue-400" />
                  </div>
                  <span className="font-semibold text-base">Pre-Deploy Scanner</span>
                </Link>
              </div>

              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-xs font-semibold mb-3">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Workspace Sign In</span>
              </div>
              <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                Sign in to your account
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Continue auditing your deployments and PDF reports.
              </p>

              {error && (
                <div className="mt-5 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-start gap-2 animate-shake">
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">
                    Email address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="developer@company.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-shadow"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-shadow"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-premium w-full py-2.5 px-4 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-60 inline-flex items-center justify-center gap-2"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Signing in...</span>
                    </>
                  ) : (
                    <>
                      <span>Sign in</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>

              <div className="my-5 flex items-center gap-3">
                <div className="flex-1 h-px bg-slate-200" />
                <span className="text-xs uppercase tracking-wider text-slate-400">or</span>
                <div className="flex-1 h-px bg-slate-200" />
              </div>

              <GoogleAuthButton />

              <p className="mt-6 text-center text-sm text-slate-600">
                Don&apos;t have an account?{' '}
                <Link to="/register" className="font-semibold text-blue-600 hover:text-blue-700">
                  Create one
                </Link>
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
