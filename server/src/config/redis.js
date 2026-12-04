const { env } = require('./env');
const { logger } = require('../utils/logger.util');

let redis;

if (env.REDIS_URL === 'memory') {
  const RedisMock = require('ioredis-mock');
  redis = new RedisMock();
  if (env.NODE_ENV === 'production') {
    logger.warn('⚠️  Using in-memory Redis fallback; set REDIS_URL for multi-instance production');
  } else {
    logger.info('🧪 Using in-memory Redis mock for development');
  }
} else {
  const Redis = require('ioredis');
  redis = new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: 3,
    enableReadyCheck: true,
    lazyConnect: true,
  });

  redis.on('connect', () => logger.info('✅ Redis connected'));
  redis.on('error', (err) => logger.error('❌ Redis error', err));
}

module.exports = redis;
