const express = require('express');
const {
  getBillingStatus,
  createCheckoutSession,
  activateDemoPro,
} = require('../controllers/billingController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);
router.get('/status', getBillingStatus);
router.post('/checkout', createCheckoutSession);
router.post('/activate-demo', activateDemoPro);

module.exports = router;
