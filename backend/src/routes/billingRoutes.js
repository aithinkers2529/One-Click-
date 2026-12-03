const express = require('express');
const {
  getBillingStatus,
  createRazorpayOrder,
  verifyRazorpayPayment,
  createCheckoutSession,
  activateDemoPro,
} = require('../controllers/billingController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);
router.get('/status', getBillingStatus);
router.post('/razorpay/order', createRazorpayOrder);
router.post('/razorpay/verify', verifyRazorpayPayment);
router.post('/checkout', createCheckoutSession);
router.post('/activate-demo', activateDemoPro);

module.exports = router;
