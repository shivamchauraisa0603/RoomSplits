require('dotenv').config();

const clean = (val) => (typeof val === 'string' ? val.trim().replace(/^["']|["']$/g, '') : val);

const required = (key) => {
  const val = clean(process.env[key]);
  if (!val) throw new Error(`Missing required env variable: ${key}`);
  return val;
};

const optional = (key, fallback) => clean(process.env[key]) || fallback;

const env = {
  PORT: parseInt(optional('PORT', '5000'), 10),
  NODE_ENV: optional('NODE_ENV', 'development'),

  MONGO_URI: required('MONGO_URI'),
  REDIS_URL: optional('REDIS_URL', 'redis://localhost:6379'),

  JWT_ACCESS_SECRET: required('JWT_ACCESS_SECRET'),
  JWT_REFRESH_SECRET: required('JWT_REFRESH_SECRET'),
  JWT_ACCESS_EXPIRES: optional('JWT_ACCESS_EXPIRES', '15m'),
  JWT_REFRESH_EXPIRES: optional('JWT_REFRESH_EXPIRES', '7d'),

  MSG91_API_KEY: optional('MSG91_API_KEY', ''),
  MSG91_SENDER_ID: optional('MSG91_SENDER_ID', 'ACCOMM'),
  MSG91_TEMPLATE_ID: optional('MSG91_TEMPLATE_ID', ''),
  OTP_EXPIRY_SECONDS: parseInt(optional('OTP_EXPIRY_SECONDS', '300'), 10),
  OTP_MAX_ATTEMPTS: parseInt(optional('OTP_MAX_ATTEMPTS', '3'), 10),
  OTP_MAX_SENDS_PER_HOUR: parseInt(optional('OTP_MAX_SENDS_PER_HOUR', '10'), 10),
  ALLOW_DEV_OTP: optional('ALLOW_DEV_OTP', 'false') === 'true',

  BREVO_API_KEY: optional('BREVO_API_KEY', ''),
  SMTP_HOST: optional('SMTP_HOST', 'smtp.gmail.com'),
  SMTP_PORT: parseInt(optional('SMTP_PORT', '587'), 10),
  SMTP_USER: optional('SMTP_USER', ''),
  SMTP_PASS: optional('SMTP_PASS', ''),
  SMTP_FROM: optional('SMTP_FROM', 'Roomsplits <roomsplits@gmail.com>'),

  CASHFREE_APP_ID: optional('CASHFREE_APP_ID', ''),
  CASHFREE_SECRET_KEY: optional('CASHFREE_SECRET_KEY', ''),
  CASHFREE_ENV: optional('CASHFREE_ENV', 'sandbox'),
  CASHFREE_API_VERSION: optional('CASHFREE_API_VERSION', '2023-08-01'),

  RAZORPAY_KEY_ID: optional('RAZORPAY_KEY_ID', ''),
  RAZORPAY_KEY_SECRET: optional('RAZORPAY_KEY_SECRET', ''),
  RAZORPAY_WEBHOOK_SECRET: optional('RAZORPAY_WEBHOOK_SECRET', ''),

  CLOUDINARY_CLOUD_NAME: optional('CLOUDINARY_CLOUD_NAME', ''),
  CLOUDINARY_API_KEY: optional('CLOUDINARY_API_KEY', ''),
  CLOUDINARY_API_SECRET: optional('CLOUDINARY_API_SECRET', ''),

  FRONTEND_URL: optional('FRONTEND_URL', 'http://localhost:3000'),
  COOKIE_SAME_SITE: optional('COOKIE_SAME_SITE', 'lax'),
  SERVE_FRONTEND: optional('SERVE_FRONTEND', 'auto'),
  ADMIN_EMAIL: optional('ADMIN_EMAIL', 'admin@platform.com'),
  ADMIN_INITIAL_PASSWORD: optional('ADMIN_INITIAL_PASSWORD', ''),
};

module.exports = { env };
