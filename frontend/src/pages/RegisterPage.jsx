import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  AlertCircle,
  Eye,
  EyeOff,
  CheckCircle2,
  ArrowRight,
  Loader2,
  Sparkles,
  Check,
} from 'lucide-react';
import { authAPI } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { extractErrorMessage } from '../utils/formatters';
import GoogleAuthButton from '../components/GoogleAuthButton';

export default function RegisterPage() {
  const navigate = useNavigate();
  const { loginSuccess } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [createdUser, setCreatedUser] = useState(null);

  const hasMinLen = password.length >= 8;
  const hasUpper = /[A-Z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const strengthScore = [hasMinLen, hasUpper, hasNumber].filter(Boolean).length;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await authAPI.register({ name, email, password });
      const { user, token } = res.data.data;
      setCreatedUser(user);
      loginSuccess(user, token);
      setTimeout(() => navigate('/dashboard'), 650);
    } catch (err) {
      const details = err?.response?.data?.error?.details;
      if (details?.length) {
        setError(details.map((d) => d.message).join(' '));
      } else {
        setError(extractErrorMessage(err, 'Registration failed.'));
      }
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
              Start with 2 free security audits in seconds.
            </h1>
            <p className="mt-3 text-sm text-slate-300 leading-relaxed">
              Every workspace includes automated URL checks, static ZIP secret scanning, CVE detection, and downloadable PDF/JSON reports.
            </p>
          </div>

          <div className="relative z-10 my-8 space-y-3">
            {[
              'HTTPS, SSL/TLS & security headers',
              'Hardcoded AWS, GitHub & API key detection',
              'npm & PyPI dependency CVE auditing',
              'One-click PDF & JSON compliance export',
            ].map((item, idx) => (
              <div
                key={item}
                style={{ animationDelay: `${idx * 80}ms` }}
                className="animate-slide-in flex items-center gap-2.5 text-xs text-slate-200 bg-slate-900/70 border border-slate-800 rounded-xl px-3.5 py-2.5"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{item}</span>
              </div>
            ))}
          </div>

          <div className="relative z-10 text-xs text-slate-400">
            Upgrade anytime to Unlimited Pro for ₹19.
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center">
          {createdUser ? (
            <div className="py-16 text-center space-y-4 animate-success-pop">
              <div className="w-16 h-16 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  Account created for {createdUser.name}!
                </h2>
                <p className="text-sm text-slate-500 mt-1">
                  Preparing your security dashboard…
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

              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold mb-3">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Free Workspace · 2 Scans Included</span>
              </div>
              <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                Create your security account
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Start scanning URLs and source archives in seconds.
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
                    Full name
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Morgan"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">
                    Email address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="alex@company.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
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
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min 8 chars, 1 uppercase, 1 number"
                      className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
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

                  {/* Password Strength Meter */}
                  {password.length > 0 && (
                    <div className="mt-2.5 space-y-2 animate-fade-in-up">
                      <div className="grid grid-cols-3 gap-1.5">
                        {[1, 2, 3].map((step) => (
                          <div
                            key={step}
                            className={`h-1.5 rounded-full transition-colors duration-300 ${
                              strengthScore >= step
                                ? strengthScore === 3
                                  ? 'bg-emerald-500'
                                  : strengthScore === 2
                                    ? 'bg-amber-500'
                                    : 'bg-red-500'
                                : 'bg-slate-200'
                            }`}
                          />
                        ))}
                      </div>
                      <div className="flex flex-wrap gap-2 text-[11px]">
                        <span
                          className={`inline-flex items-center gap-1 ${
                            hasMinLen ? 'text-emerald-600 font-medium' : 'text-slate-400'
                          }`}
                        >
                          <Check className="w-3 h-3" /> 8+ chars
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 ${
                            hasUpper ? 'text-emerald-600 font-medium' : 'text-slate-400'
                          }`}
                        >
                          <Check className="w-3 h-3" /> 1 uppercase
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 ${
                            hasNumber ? 'text-emerald-600 font-medium' : 'text-slate-400'
                          }`}
                        >
                          <Check className="w-3 h-3" /> 1 number
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-premium w-full py-2.5 px-4 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-60 inline-flex items-center justify-center gap-2"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Creating account...</span>
                    </>
                  ) : (
                    <>
                      <span>Create account</span>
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
                Already registered?{' '}
                <Link to="/login" className="font-semibold text-blue-600 hover:text-blue-700">
                  Sign in
                </Link>
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
