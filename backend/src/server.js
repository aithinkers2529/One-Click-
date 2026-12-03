const app = require('./app');
const env = require('./config/env');
const prisma = require('./config/prisma');
const logger = require('./utils/logger');

if (!process.env.VERCEL) {
  const server = app.listen(env.port, () => {
    logger.info('Security Scanner API listening', {
      port: env.port,
      nodeEnv: env.nodeEnv,
    });
  });

  async function shutdown(signal) {
    logger.info(`Received ${signal}, shutting down gracefully...`);
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

module.exports = app;
