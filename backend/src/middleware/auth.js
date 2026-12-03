const jwt = require('jsonwebtoken');
const env = require('../config/env');
const prisma = require('../config/prisma');

/**
 * Verifies the Bearer JWT token and attaches the user record to req.user.
 */
async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        error: { message: 'Authentication required. Missing Bearer token.', code: 'UNAUTHORIZED' },
      });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return res.status(401).json({
        success: false,
        error: { message: 'Invalid authentication token.', code: 'UNAUTHORIZED' },
      });
    }

    const payload = jwt.verify(token, env.jwtSecret);
    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: { id: true, name: true, email: true, role: true, plan: true, createdAt: true },
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        error: { message: 'User account no longer exists.', code: 'UNAUTHORIZED' },
      });
    }

    req.user = user;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError' || err.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        error: { message: 'Session expired or invalid token.', code: 'INVALID_TOKEN' },
      });
    }
    next(err);
  }
}

/**
 * Enforces ADMIN role authorization. Must be used after authenticate().
 */
function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'ADMIN') {
    return res.status(403).json({
      success: false,
      error: { message: 'Forbidden. Administrator privileges required.', code: 'FORBIDDEN' },
    });
  }
  next();
}

module.exports = { authenticate, requireAdmin };
