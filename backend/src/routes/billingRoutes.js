const express = require('express');
const {
  getBillingStatus,
  createRazorpayOrder,
  verifyRazorpayPayment,
  handleRazorpayWebhook,
  createCheckoutSession,
  activateDemoPro,
} = require('../controllers/billingController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// Public webhook endpoint (verified via x-razorpay-signature HMAC)
router.post('/razorpay/webhook', handleRazorpayWebhook);

router.use(authenticate);
router.get('/status', getBillingStatus);
router.post('/razorpay/order', createRazorpayOrder);
router.post('/razorpay/verify', verifyRazorpayPayment);
router.post('/checkout', createCheckoutSession);
router.post('/activate-demo', activateDemoPro);

module.exports = router;
