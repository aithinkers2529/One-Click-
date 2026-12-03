const crypto = require('crypto');
const prisma = require('../config/prisma');
const { AppError } = require('../middleware/errorHandler');

const FREE_SCAN_LIMIT = 2;

async function getBillingStatus(req, res, next) {
  try {
    const usedScans = await prisma.scan.count({
      where: { project: { userId: req.user.id } },
    });
    const isUnlimited = req.user.plan === 'PRO' || req.user.role === 'ADMIN';
    const razorpayConfigured = Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
    const stripeConfigured = Boolean(process.env.STRIPE_SECRET_KEY);

    res.json({
      success: true,
      data: {
        plan: req.user.plan || 'FREE',
        freeScanLimit: FREE_SCAN_LIMIT,
        usedScans,
        scansRemaining: isUnlimited ? null : Math.max(0, FREE_SCAN_LIMIT - usedScans),
        razorpayConfigured,
        razorpayKeyId: razorpayConfigured ? process.env.RAZORPAY_KEY_ID : null,
        stripeConfigured,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function createRazorpayOrder(req, res, next) {
  try {
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) {
      throw new AppError(
        'Razorpay is not configured yet. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in environment variables.',
        503,
        'RAZORPAY_NOT_CONFIGURED'
      );
    }

    const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const amountPaise = parseInt(process.env.RAZORPAY_PRO_AMOUNT_PAISE || '900', 10); // Rs 9 default

    const rzRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: 'INR',
        receipt: `rcpt_${req.user.id.slice(0, 12)}_${Date.now()}`,
        notes: {
          userId: req.user.id,
          email: req.user.email,
          plan: 'PRO',
        },
      }),
    });

    const order = await rzRes.json();
    if (!rzRes.ok) {
      throw new AppError(order?.error?.description || 'Failed to create Razorpay order.', 502, 'RAZORPAY_ERROR');
    }

    res.json({
      success: true,
      data: {
        orderId: order.id,
        amount: order.amount,
        currency: order.currency,
        keyId,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function verifyRazorpayPayment(req, res, next) {
  try {
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keySecret) {
      throw new AppError('Razorpay secret not configured.', 503, 'RAZORPAY_NOT_CONFIGURED');
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      throw new AppError('Missing Razorpay payment verification fields.', 400, 'VALIDATION_ERROR');
    }

    const expected = crypto
      .createHmac('sha256', keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    const sigBuf = Buffer.from(String(razorpay_signature), 'utf8');
    const expBuf = Buffer.from(expected, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      throw new AppError('Invalid Razorpay payment signature.', 400, 'INVALID_SIGNATURE');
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
        paymentId: razorpay_payment_id,
        message: 'Payment verified! Pro plan is now active with unlimited scans.',
      },
    });
  } catch (err) {
    next(err);
  }
}

async function handleRazorpayWebhook(req, res, next) {
  try {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || process.env.RAZORPAY_KEY_SECRET;
    const signature = req.headers['x-razorpay-signature'];
    if (!webhookSecret || !signature) {
      throw new AppError('Missing webhook signature or secret.', 400, 'WEBHOOK_ERROR');
    }

    const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from(JSON.stringify(req.body || {}));
    const expected = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');

    const sigBuf = Buffer.from(String(signature), 'utf8');
    const expBuf = Buffer.from(expected, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      throw new AppError('Invalid Razorpay webhook signature.', 400, 'INVALID_SIGNATURE');
    }

    const event = JSON.parse(rawBody.toString('utf8'));
    if (event.event === 'payment.captured' || event.event === 'order.paid') {
      const userId =
        event?.payload?.payment?.entity?.notes?.userId ||
        event?.payload?.order?.entity?.notes?.userId;
      if (userId) {
        await prisma.user.update({
          where: { id: String(userId) },
          data: { plan: 'PRO' },
        });
      }
    }

    res.json({ success: true, received: true });
  } catch (err) {
    next(err);
  }
}

async function createCheckoutSession(req, res, next) {
  try {
    const stripeKey = process.env.STRIPE_SECRET_KEY;
    if (!stripeKey) {
      throw new AppError('Stripe is not configured on the server.', 503, 'BILLING_NOT_CONFIGURED');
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
    const hasLiveGateway =
      Boolean(process.env.STRIPE_SECRET_KEY) ||
      Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
    if (hasLiveGateway) {
      throw new AppError('Live payment gateway is enabled; demo activation is disabled.', 403, 'FORBIDDEN');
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

module.exports = {
  getBillingStatus,
  createRazorpayOrder,
  verifyRazorpayPayment,
  handleRazorpayWebhook,
  createCheckoutSession,
  activateDemoPro,
};
