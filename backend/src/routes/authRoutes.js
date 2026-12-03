const express = require('express');
const {
  register,
  login,
  getProfile,
  getGoogleStatus,
  googleAuthRedirect,
  googleAuthCallback,
} = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimiter');

const router = express.Router();

router.post('/register', authLimiter, register);
router.post('/login', authLimiter, login);
router.get('/profile', authenticate, getProfile);

router.get('/google/status', getGoogleStatus);
router.get('/google', authLimiter, googleAuthRedirect);
router.get('/google/callback', authLimiter, googleAuthCallback);

module.exports = router;
