const app = require('./app');
const { env } = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const redis = require('./config/redis');
const { logger } = require('./utils/logger.util');
const { startVisitJobs } = require('./jobs/visit.job');
const { startReconciliationJob } = require('./jobs/reconciliation.job');
const { ensureAdminAndSettings, seedDevDatabase } = require('./utils/seed.util');
const { verifyMailConnection } = require('./utils/otp.util');

const bootstrap = async () => {
  // Connect to MongoDB
  await connectDB();

  // Connect to Redis
  if (typeof redis.connect === 'function' && redis.status === 'wait') {
    await redis.connect().catch(() => {
      // Redis may already be connected (lazyConnect / mock handles this)
    });
  }

  // Always ensure admin & default platform settings exist; seed sample data only in development
  if (env.NODE_ENV === 'development') {
    await seedDevDatabase();
  } else {
    await ensureAdminAndSettings();
  }

  // Start background cron jobs
  startVisitJobs();
  startReconciliationJob();

  // Check SMTP readiness (non-blocking)
  void verifyMailConnection();

  // Start HTTP server
  const server = app.listen(env.PORT, () => {
    logger.info(`🚀 Server running on port ${env.PORT} [${env.NODE_ENV}]`);
  });

  // Graceful shutdown
  const shutdown = async (signal) => {
    logger.info(`${signal} received — shutting down gracefully`);
    server.close(async () => {
      if (typeof redis.quit === 'function') {
        await redis.quit().catch(() => {});
      }
      await disconnectDB();
      logger.info('Server closed');
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  process.on('unhandledRejection', (reason) => {
    logger.error('Unhandled rejection', reason);
    process.exit(1);
  });
};

bootstrap();
