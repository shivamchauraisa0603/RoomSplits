const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const { env } = require('./env');
const { logger } = require('../utils/logger.util');

let memoryServer = null;

const connectDB = async () => {
  try {
    let uri = env.MONGO_URI;
    if (uri === 'memory' && env.NODE_ENV !== 'production') {
      const { MongoMemoryServer } = require('mongodb-memory-server');
      const dbPath = path.resolve(__dirname, '../../.dev-db');
      fs.mkdirSync(dbPath, { recursive: true });
      try {
        memoryServer = await MongoMemoryServer.create({
          instance: { dbPath, storageEngine: 'wiredTiger' },
        });
        logger.info('💾 Using persistent local MongoDB (.dev-db)');
      } catch (persistErr) {
        logger.warn(`Persistent .dev-db fallback to ephemeral memory: ${persistErr.message}`);
        memoryServer = await MongoMemoryServer.create();
        logger.info('🧪 Using ephemeral MongoMemoryServer instance for development');
      }
      uri = memoryServer.getUri();
    } else if (uri === 'memory' && env.NODE_ENV === 'production') {
      throw new Error('MONGO_URI cannot be "memory" in production. Provide a MongoDB / Atlas connection string.');
    }

    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 10000,
    });
    logger.info('✅ MongoDB connected');
  } catch (err) {
    logger.error('❌ MongoDB connection failed', err);
    process.exit(1);
  }
};

const disconnectDB = async () => {
  await mongoose.disconnect().catch(() => {});
  if (memoryServer) {
    await memoryServer.stop().catch(() => {});
    memoryServer = null;
  }
};

mongoose.connection.on('disconnected', () => {
  logger.warn('⚠️  MongoDB disconnected');
});

module.exports = { connectDB, disconnectDB };
