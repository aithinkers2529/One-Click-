const logger = require('../utils/logger');

class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR', details = null) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    error: {
      message: `Route ${req.method} ${req.originalUrl} not found.`,
      code: 'NOT_FOUND',
    },
  });
}

function errorHandler(err, req, res, _next) {
  // Handle Multer upload errors cleanly
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({
      success: false,
      error: {
        message: 'Uploaded file exceeds the maximum allowed size limit.',
        code: 'FILE_TOO_LARGE',
      },
    });
  }

  if (err.name === 'ZodError') {
    return res.status(400).json({
      success: false,
      error: {
        message: 'Validation failed.',
        code: 'VALIDATION_ERROR',
        details: err.errors.map((e) => ({ path: e.path.join('.'), message: e.message })),
      },
    });
  }

  if (
    err.name === 'PrismaClientInitializationError' ||
    err.code === 'P1001' ||
    (err.message && err.message.includes("Can't reach database server"))
  ) {
    logger.error('Database connection error', { path: req.originalUrl, error: err.message });
    return res.status(503).json({
      success: false,
      error: {
        message:
          'Database connection unavailable. Please start MySQL (localhost:3306) or configure DATABASE_URL in backend/.env and run "npx prisma migrate deploy".',
        code: 'DATABASE_UNAVAILABLE',
      },
    });
  }

  const statusCode = err.statusCode || 500;
  const code = err.code || 'INTERNAL_ERROR';

  if (statusCode >= 500) {
    logger.error('Unhandled server error', {
      path: req.originalUrl,
      method: req.method,
      error: err.message,
    });
  }

  res.status(statusCode).json({
    success: false,
    error: {
      message: statusCode >= 500 && process.env.NODE_ENV === 'production'
        ? 'An internal server error occurred.'
        : err.message || 'An error occurred.',
      code,
      ...(err.details ? { details: err.details } : {}),
    },
  });
}

module.exports = { AppError, notFoundHandler, errorHandler };
