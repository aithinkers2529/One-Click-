const express = require('express');
const {
  getBillingStatus,
  createCashfreeOrder,
  verifyCashfreeOrder,
  handleCashfreeWebhook,
  createRazorpayOrder,
  verifyRazorpayPayment,
  handleRazorpayWebhook,
  createCheckoutSession,
  activateDemoPro,
} = require('../controllers/billingController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// Public webhook endpoints (verified via HMAC signatures)
router.post('/cashfree/webhook', handleCashfreeWebhook);
router.post('/razorpay/webhook', handleRazorpayWebhook);

router.use(authenticate);
router.get('/status', getBillingStatus);
router.post('/cashfree/order', createCashfreeOrder);
router.post('/cashfree/verify', verifyCashfreeOrder);
router.post('/razorpay/order', createRazorpayOrder);
router.post('/razorpay/verify', verifyRazorpayPayment);
router.post('/checkout', createCheckoutSession);
router.post('/activate-demo', activateDemoPro);

module.exports = router;
