const fs = require('fs');
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const compression = require('compression');

const { env } = require('./config/env');
const { globalRateLimit } = require('./middleware/rateLimit.middleware');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler.middleware');

// Route imports
const authRoutes = require('./modules/auth/auth.routes');
const userRoutes = require('./modules/users/users.routes');
const ownerRoutes = require('./modules/owners/owners.routes');
const propertyRoutes = require('./modules/properties/properties.routes');
const visitRoutes = require('./modules/visits/visits.routes');
const bookingRoutes = require('./modules/bookings/bookings.routes');
const paymentRoutes = require('./modules/payments/payments.routes');
const depositRoutes = require('./modules/deposits/deposits.routes');
const inspectionRoutes = require('./modules/inspections/inspections.routes');
const reviewRoutes = require('./modules/reviews/reviews.routes');
const supportRoutes = require('./modules/support/support.routes');
const adminRoutes = require('./modules/admin/admin.routes');
const { seoRouter, sitemapHandler } = require('./modules/seo/seo.routes');

const app = express();

app.set('trust proxy', 1);

// ─── Security & Core Middleware ───────────────────────────────────────────────
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: false,
  }),
);

const allowedOrigins = env.FRONTEND_URL.split(',').map((o) => o.trim()).filter(Boolean);
app.use(
  cors((req, callback) => {
    const origin = req.headers.origin;
    const host = req.get('host');
    const isSameHostOrigin =
      Boolean(origin && host) &&
      (origin === `https://${host}` || origin === `http://${host}`);

    if (!origin || isSameHostOrigin || allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
      callback(null, {
        origin: true,
        credentials: true,
        methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      });
    } else {
      callback(new Error(`Origin ${origin} not allowed by CORS`));
    }
  }),
);

app.use(compression());
app.use(
  express.json({
    limit: '100kb',
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);
app.use(express.urlencoded({ extended: true, limit: '10kb' }));
app.use(cookieParser());

// ─── Logging ──────────────────────────────────────────────────────────────────
if (env.NODE_ENV !== 'test') {
  app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));
}

// ─── Rate Limiting ────────────────────────────────────────────────────────────
app.use('/api', globalRateLimit);

// ─── Health Check & Local Dev Uploads ─────────────────────────────────────────
app.use('/uploads', express.static(path.resolve(__dirname, '../uploads')));
app.get('/api/v1/health', (_req, res) => {
  res.json({ success: true, data: { status: 'ok', timestamp: new Date().toISOString() } });
});

// ─── API Routes & Dynamic SEO Endpoints ───────────────────────────────────────
app.get('/sitemap.xml', sitemapHandler);
app.use('/api/v1/seo', seoRouter);
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/owners', ownerRoutes);
app.use('/api/v1/properties', propertyRoutes);
app.use('/api/v1/visits', visitRoutes);
app.use('/api/v1/bookings', bookingRoutes);
app.use('/api/v1/payments', paymentRoutes);
app.use('/api/v1/deposits', depositRoutes);
app.use('/api/v1/inspections', inspectionRoutes);
app.use('/api/v1/reviews', reviewRoutes);
app.use('/api/v1/support', supportRoutes);
app.use('/api/v1/admin', adminRoutes);

// ─── Optional Built Frontend Serving (Single-Server Deploy) ───────────────────
const frontendDist = path.resolve(__dirname, '../../frontend/dist');
const frontendIndex = path.join(frontendDist, 'index.html');
const shouldServeFrontend =
  env.SERVE_FRONTEND === 'true' ||
  (env.SERVE_FRONTEND === 'auto' && env.NODE_ENV === 'production' && fs.existsSync(frontendIndex));

if (shouldServeFrontend && fs.existsSync(frontendIndex)) {
  app.use(
    express.static(frontendDist, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('sw.js') || filePath.endsWith('manifest.webmanifest')) {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        }
      },
    }),
  );
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) {
      return next();
    }
    return res.sendFile(frontendIndex);
  });
}

// ─── 404 & Error Handlers ─────────────────────────────────────────────────────
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
