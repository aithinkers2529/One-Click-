const prisma = require('../config/prisma');
const { AppError } = require('../middleware/errorHandler');

const FREE_SCAN_LIMIT = 2;

async function getBillingStatus(req, res, next) {
  try {
    const usedScans = await prisma.scan.count({
      where: { project: { userId: req.user.id } },
    });
    const isUnlimited = req.user.plan === 'PRO' || req.user.role === 'ADMIN';

    res.json({
      success: true,
      data: {
        plan: req.user.plan || 'FREE',
        freeScanLimit: FREE_SCAN_LIMIT,
        usedScans,
        scansRemaining: isUnlimited ? null : Math.max(0, FREE_SCAN_LIMIT - usedScans),
        stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY),
      },
    });
  } catch (err) {
    next(err);
  }
}

async function createCheckoutSession(req, res, next) {
  try {
    const stripeKey = process.env.STRIPE_SECRET_KEY;
    if (!stripeKey) {
      throw new AppError(
        'Stripe is not configured on the server yet. Set STRIPE_SECRET_KEY in environment variables or use Demo Activation for hackathon testing.',
        503,
        'BILLING_NOT_CONFIGURED'
      );
    }

    const origin =
      req.headers.origin || process.env.FRONTEND_URL || 'https://one-click-security-scanner.vercel.app';

    const params = new URLSearchParams({
      mode: 'payment',
      success_url: `${origin}/upgrade?payment=success`,
      cancel_url: `${origin}/upgrade?payment=cancelled`,
      customer_email: req.user.email,
      'line_items[0][price_data][currency]': 'usd',
      'line_items[0][price_data][product_data][name]': 'Pre-Deploy Scanner Pro (Unlimited Scans)',
      'line_items[0][price_data][unit_amount]': '1900',
      'line_items[0][quantity]': '1',
      'metadata[userId]': req.user.id,
    });

    const stripeRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${stripeKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params,
    });

    const session = await stripeRes.json();
    if (!stripeRes.ok) {
      throw new AppError(session?.error?.message || 'Stripe checkout failed.', 502, 'STRIPE_ERROR');
    }

    res.json({ success: true, data: { checkoutUrl: session.url, sessionId: session.id } });
  } catch (err) {
    next(err);
  }
}

async function activateDemoPro(req, res, next) {
  try {
    if (process.env.STRIPE_SECRET_KEY) {
      throw new AppError('Live Stripe billing is enabled; demo activation is disabled.', 403, 'FORBIDDEN');
    }

    const updated = await prisma.user.update({
      where: { id: req.user.id },
      data: { plan: 'PRO' },
      select: { id: true, name: true, email: true, role: true, plan: true, createdAt: true },
    });

    res.json({
      success: true,
      data: {
        user: updated,
        message: 'Pro plan activated (Demo Mode). You now have unlimited scans.',
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { getBillingStatus, createCheckoutSession, activateDemoPro };
