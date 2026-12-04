import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  CreditCard,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import { billingAPI } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { extractErrorMessage } from '../utils/formatters';

function loadScript(src, globalName) {
  return new Promise((resolve) => {
    if (window[globalName]) return resolve(true);
    const script = document.createElement('script');
    script.src = src;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function UpgradePage() {
  const { user, refreshProfile } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [billing, setBilling] = useState(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    const cfOrderId = searchParams.get('cashfree_order_id');
    if (searchParams.get('payment') === 'cancelled') {
      setError('Payment was cancelled. You can retry anytime.');
    }

    async function init() {
      try {
        if (cfOrderId) {
          setProcessing(true);
          const verifyRes = await billingAPI.verifyCashfreeOrder(cfOrderId);
          setSuccessMsg(verifyRes.data.data.message);
          await refreshProfile();
          setSearchParams({}, { replace: true });
        }
      } catch (err) {
        setError(extractErrorMessage(err, 'Cashfree payment verification failed.'));
      } finally {
        setProcessing(false);
      }

      try {
        const res = await billingAPI.status();
        setBilling(res.data.data);
      } catch (err) {
        setError(extractErrorMessage(err, 'Failed to load billing status.'));
      } finally {
        setLoading(false);
      }
    }

    init();
  }, [searchParams, setSearchParams, refreshProfile]);

  const handleCashfreePayment = async () => {
    setError('');
    setSuccessMsg('');
    setProcessing(true);

    try {
      const sdkLoaded = await loadScript('https://sdk.cashfree.com/js/v3/cashfree.js', 'Cashfree');
      if (!sdkLoaded) {
        throw new Error('Failed to load Cashfree Checkout SDK.');
      }

      const orderRes = await billingAPI.createCashfreeOrder();
      const { paymentSessionId, cashfreeEnv } = orderRes.data.data;

      const cashfree = window.Cashfree({
        mode: cashfreeEnv === 'production' ? 'production' : 'sandbox',
      });

      await cashfree.checkout({
        paymentSessionId,
        redirectTarget: '_self',
      });
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to initialize Cashfree payment.'));
      setProcessing(false);
    }
  };

  const handleRazorpayPayment = async () => {
    setError('');
    setSuccessMsg('');
    setProcessing(true);

    try {
      const sdkLoaded = await loadScript('https://checkout.razorpay.com/v1/checkout.js', 'Razorpay');
      if (!sdkLoaded) {
        throw new Error('Failed to load Razorpay Checkout SDK.');
      }

      const orderRes = await billingAPI.createRazorpayOrder();
      const { orderId, amount, currency, keyId } = orderRes.data.data;

      const options = {
        key: keyId,
        amount,
        currency,
        name: 'Pre-Deploy Security Scanner',
        description: 'Pro Plan — Unlimited URL & ZIP Security Scans',
        order_id: orderId,
        prefill: {
          name: user?.name || '',
          email: user?.email || '',
        },
        theme: {
          color: '#0F172A',
        },
        config: {
          display: {
            blocks: {
              upi: {
                name: 'Pay via UPI / QR Code',
                instruments: [{ method: 'upi' }],
              },
            },
            sequence: ['block.upi'],
            preferences: {
              show_default_blocks: true,
            },
          },
        },
        handler: async (response) => {
          try {
            const verifyRes = await billingAPI.verifyRazorpayPayment(response);
            setSuccessMsg(verifyRes.data.data.message);
            await refreshProfile();
            const statusRes = await billingAPI.status();
            setBilling(statusRes.data.data);
          } catch (verifyErr) {
            setError(extractErrorMessage(verifyErr, 'Payment verification failed.'));
          } finally {
            setProcessing(false);
          }
        },
        modal: {
          ondismiss: () => {
            setProcessing(false);
          },
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', (resp) => {
        setError(resp?.error?.description || 'Razorpay payment failed.');
        setProcessing(false);
      });
      rzp.open();
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to initialize Razorpay payment.'));
      setProcessing(false);
    }
  };

  const handleStripeCheckout = async () => {
    setError('');
    setProcessing(true);
    try {
      const res = await billingAPI.checkout();
      if (res.data.data?.checkoutUrl) {
        window.location.href = res.data.data.checkoutUrl;
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to start Stripe checkout.'));
      setProcessing(false);
    }
  };

  const handleDemoActivate = async () => {
    setError('');
    setSuccessMsg('');
    setProcessing(true);
    try {
      const res = await billingAPI.activateDemo();
      setSuccessMsg(res.data.data.message);
      await refreshProfile();
      const statusRes = await billingAPI.status();
      setBilling(statusRes.data.data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to activate Pro demo plan.'));
    } finally {
      setProcessing(false);
    }
  };

  const isPro = billing?.plan === 'PRO';

  return (
    <DashboardLayout
      title="Plan & Billing"
      subtitle="Free accounts include 2 security scans — upgrade to Pro for unlimited scanning"
    >
      {error && (
        <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-start gap-2">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <Link
            to="/scans/new"
            className="inline-flex items-center gap-1 font-semibold text-emerald-900 hover:underline"
          >
            <span>Start a Scan</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      )}

      {loading ? (
        <div className="h-56 rounded-xl bg-white border border-slate-200 animate-pulse" />
      ) : (
        <div className="space-y-6 max-w-4xl">
          {/* Usage Meter */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Current Plan
              </div>
              <div className="text-xl font-bold text-slate-900 mt-1">
                {isPro ? 'Pro Plan (Unlimited)' : 'Free Starter Plan'}
              </div>
              <p className="text-xs text-slate-600 mt-0.5">
                {isPro
                  ? `You have run ${billing?.usedScans ?? 0} scan(s) with unlimited access.`
                  : `Used ${billing?.usedScans ?? 0} of ${billing?.freeScanLimit ?? 2} free scans.`}
              </p>
            </div>
            <span
              className={`px-3 py-1 rounded-full text-xs font-semibold border ${
                isPro
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-slate-100 text-slate-700 border-slate-200'
              }`}
            >
              {isPro ? 'PRO ACTIVE' : `${billing?.scansRemaining ?? 0} FREE SCANS LEFT`}
            </span>
          </div>

          {/* Plan Comparison */}
          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl border border-slate-200 p-6 flex flex-col justify-between card-interactive animate-fade-in-up stagger-1">
              <div>
                <div className="text-sm font-semibold text-slate-900">Free Starter</div>
                <div className="mt-2 flex items-baseline gap-1">
                  <span className="text-3xl font-bold text-slate-900">₹0</span>
                  <span className="text-xs text-slate-500">/ forever</span>
                </div>
                <ul className="mt-5 space-y-2.5 text-xs text-slate-600">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Up to 2 website URL or source ZIP scans</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>0–100 security score &amp; severity breakdown</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Downloadable PDF assessment report</span>
                  </li>
                </ul>
              </div>
              <div className="mt-6 pt-4 border-t border-slate-100 text-xs font-semibold text-slate-500">
                {isPro ? 'Included in Pro' : 'Your Current Plan'}
              </div>
            </div>

            <div className="bg-white rounded-xl border-2 border-blue-600 p-6 flex flex-col justify-between shadow-sm card-interactive animate-fade-in-up stagger-2">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-900">Pro Security Plan</span>
                  <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[11px] font-semibold border border-blue-200">
                    Recommended
                  </span>
                </div>
                <div className="mt-2 flex items-baseline gap-1">
                  <span className="text-3xl font-bold text-slate-900">₹19</span>
                  <span className="text-xs text-slate-500">/ one-time unlock</span>
                </div>
                <ul className="mt-5 space-y-2.5 text-xs text-slate-600">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                    <span>Unlimited Website URL &amp; Source ZIP scans</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                    <span>Release Gate Verdict &amp; PR summary generator</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                    <span>Copy-paste fix snippets, PDF &amp; JSON exports</span>
                  </li>
                </ul>
              </div>

              <div className="mt-6 space-y-2.5">
                {isPro ? (
                  <div className="w-full py-2.5 px-4 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold text-center flex items-center justify-center gap-2">
                    <ShieldCheck className="w-4 h-4" />
                    <span>Pro Plan Active — Unlimited Scans Unlocked</span>
                  </div>
                ) : billing?.cashfreeConfigured ? (
                  <button
                    onClick={handleCashfreePayment}
                    disabled={processing}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>{processing ? 'Opening Cashfree...' : 'Pay ₹19 via UPI / QR / Card (Cashfree)'}</span>
                  </button>
                ) : billing?.razorpayConfigured ? (
                  <button
                    onClick={handleRazorpayPayment}
                    disabled={processing}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>{processing ? 'Opening Razorpay...' : 'Pay ₹19 with Razorpay (UPI / Card)'}</span>
                  </button>
                ) : billing?.stripeConfigured ? (
                  <button
                    onClick={handleStripeCheckout}
                    disabled={processing}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>{processing ? 'Redirecting to Stripe...' : 'Pay with Stripe'}</span>
                  </button>
                ) : (
                  <button
                    onClick={handleDemoActivate}
                    disabled={processing}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-50"
                  >
                    <Sparkles className="w-4 h-4 text-blue-400" />
                    <span>
                      {processing ? 'Activating...' : 'Complete Payment (Demo Mode — Unlock Pro)'}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
