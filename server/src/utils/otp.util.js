const nodemailer = require('nodemailer');
const redis = require('../config/redis');
const { env } = require('../config/env');
const { logger } = require('./logger.util');
const { AppError } = require('./appError.util');
const { ErrorCode } = require('../constants/errorCodes');

const OTP_PREFIX = 'otp:';
const OTP_ATTEMPT_PREFIX = 'otp:attempts:';
const OTP_SEND_COUNT_PREFIX = 'otp:sends:';

let mailTransporter = null;

const getBrevoApiKey = () =>
  env.BREVO_API_KEY || (env.SMTP_PASS && env.SMTP_PASS.startsWith('xkeysib-') ? env.SMTP_PASS : '');

const getMailTransporter = () => {
  if (!env.SMTP_USER || !env.SMTP_PASS) return null;
  if (!mailTransporter) {
    mailTransporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 10000,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    });
  }
  return mailTransporter;
};

const hasEmailDelivery = () => Boolean(getBrevoApiKey() || getMailTransporter());
const hasSmsDelivery = () => Boolean(env.MSG91_API_KEY && env.MSG91_TEMPLATE_ID);

const generateOtp = () => Math.floor(100000 + Math.random() * 900000).toString();

const storeOtp = async (mobile) => {
  const otp = generateOtp();
  await redis.set(`${OTP_PREFIX}${mobile}`, otp, 'EX', env.OTP_EXPIRY_SECONDS);
  await redis.del(`${OTP_ATTEMPT_PREFIX}${mobile}`);
  return otp;
};

const verifyOtp = async (mobile, otp) => {
  const attemptsKey = `${OTP_ATTEMPT_PREFIX}${mobile}`;
  const attempts = parseInt((await redis.get(attemptsKey)) || '0', 10);

  if (attempts >= env.OTP_MAX_ATTEMPTS) {
    throw new AppError(
      'Maximum OTP verification attempts exceeded. Please request a new OTP.',
      429,
      ErrorCode.AUTH_OTP_MAX_ATTEMPTS,
    );
  }

  const stored = await redis.get(`${OTP_PREFIX}${mobile}`);
  if (!stored) {
    throw new AppError(
      'OTP has expired or was not requested. Please request a new OTP.',
      400,
      ErrorCode.AUTH_OTP_EXPIRED,
    );
  }

  if (stored !== otp) {
    await redis.incr(attemptsKey);
    await redis.expire(attemptsKey, 600);
    return false;
  }

  await redis.del(`${OTP_PREFIX}${mobile}`);
  await redis.del(attemptsKey);
  return true;
};

const checkSendRateLimit = async (identifier) => {
  const key = `${OTP_SEND_COUNT_PREFIX}${identifier}`;
  const count = parseInt((await redis.get(key)) || '0', 10);
  if (count >= env.OTP_MAX_SENDS_PER_HOUR) {
    throw new AppError(
      'Too many OTP requests for this account. Please try again later.',
      429,
      ErrorCode.AUTH_OTP_RATE_LIMIT,
    );
  }
};

const recordSendAttempt = async (identifier) => {
  const key = `${OTP_SEND_COUNT_PREFIX}${identifier}`;
  const pipeline = redis.pipeline();
  pipeline.incr(key);
  pipeline.expire(key, 3600);
  await pipeline.exec();
};

const maskEmail = (email) => {
  const [local, domain] = String(email).split('@');
  if (!domain) return email;
  const head = local.slice(0, 2);
  return `${head}${'*'.repeat(Math.max(local.length - 2, 2))}@${domain}`;
};

const verifyMailConnection = async () => {
  if (getBrevoApiKey()) {
    logger.info('✅ Email OTP ready via Brevo HTTPS API (port 443)');
    return true;
  }
  const transporter = getMailTransporter();
  if (!transporter) {
    logger.info('ℹ️ Email OTP provider not configured (dev OTP mode active)');
    return false;
  }
  try {
    await transporter.verify();
    logger.info(`✅ Email OTP SMTP ready (${env.SMTP_HOST}:${env.SMTP_PORT})`);
    return true;
  } catch (err) {
    logger.warn(`⚠️ Email OTP SMTP verification failed: ${err.message}`);
    return false;
  }
};

const formatFromAddress = (raw) => {
  const val = String(raw || '').trim();
  if (!val) return 'Roomsplits <roomsplits@gmail.com>';
  if (val.includes('<') && val.includes('>')) return val;
  const parts = val.split(/\s+/);
  const emailPart = parts.find((p) => p.includes('@'));
  if (emailPart && parts.length > 1) {
    const namePart = parts.filter((p) => p !== emailPart).join(' ');
    return `${namePart} <${emailPart}>`;
  }
  return val;
};

const parseSenderParts = (raw) => {
  const formatted = formatFromAddress(raw);
  const angle = formatted.match(/^(.+?)\s*<([^>]+)>$/);
  if (angle) {
    return { name: angle[1].trim().replace(/^["']|["']$/g, ''), email: angle[2].trim() };
  }
  return { name: 'Roomsplits', email: formatted.trim() };
};

const sendTransactionalEmail = async ({ to, subject, text, html }) => {
  const recipient = String(to || '').trim().toLowerCase();
  if (!recipient) {
    throw new AppError('Recipient email address is required', 422, ErrorCode.VALIDATION_ERROR);
  }
  if (recipient.endsWith('@test.local')) {
    logger.info(`[TEST] Skipped external email to ${recipient}: ${subject}`);
    return { skipped: true };
  }

  const brevoKey = getBrevoApiKey();
  const transporter = getMailTransporter();
  if (!brevoKey && !transporter) {
    throw new AppError('Email delivery service is not configured', 503, ErrorCode.INTERNAL_ERROR);
  }

  if (brevoKey) {
    const sender = parseSenderParts(env.SMTP_FROM);
    try {
      const response = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          accept: 'application/json',
          'api-key': brevoKey,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          sender,
          to: [{ email: recipient }],
          subject,
          textContent: text,
          htmlContent: html,
        }),
        signal: AbortSignal.timeout(12000),
      });
      if (!response.ok) {
        const errBody = await response.text().catch(() => '');
        logger.error(`Brevo HTTPS API error (${response.status}): ${errBody}`);
        throw new Error(`Brevo API returned ${response.status}`);
      }
      logger.info(`Email sent via Brevo HTTPS API from ${sender.email} to ${maskEmail(recipient)}`);
      return { sent: true, from: sender.email };
    } catch (err) {
      logger.error(`Failed to send email via Brevo HTTPS API to ${maskEmail(recipient)}: ${err.message}`);
      throw new AppError(
        `Could not deliver email right now. Ensure BREVO_API_KEY and verified sender (${sender.email}) are active.`,
        502,
        ErrorCode.INTERNAL_ERROR,
      );
    }
  }

  const from = formatFromAddress(env.SMTP_FROM);
  try {
    await transporter.sendMail({
      from,
      to: recipient,
      subject,
      text,
      html,
    });
  } catch (err) {
    logger.error(`Failed to send email to ${maskEmail(recipient)}: ${err.message}`);
    throw new AppError(
      'Could not deliver email right now. Please verify email settings or try again.',
      502,
      ErrorCode.INTERNAL_ERROR,
    );
  }
  logger.info(`Email sent from ${from} to ${maskEmail(recipient)}`);
  return { sent: true, from };
};

const sendOtpEmail = async (email, otp) => {
  const expiryMins = Math.ceil(env.OTP_EXPIRY_SECONDS / 60);
  const subject = `${otp} is your Roomsplits verification code`;
  const text = `Your Roomsplits 6-digit verification code is ${otp}. It is valid for ${expiryMins} minutes. Do not share this code with anyone.`;
  const html = `
        <div style="font-family: Inter, Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; border: 1px solid #e2e7ff; border-radius: 12px; background: #faf8ff; color: #131b2e;">
          <h2 style="margin: 0 0 8px; color: #0037b0;">Roomsplits Verification</h2>
          <p style="margin: 0 0 20px; color: #434655; font-size: 14px;">Use this 6-digit code to verify your account. It expires in ${expiryMins} minutes.</p>
          <div style="font-size: 32px; font-weight: 800; letter-spacing: 6px; padding: 16px; text-align: center; background: #ffffff; border-radius: 10px; border: 1px solid #c4c5d7; color: #0037b0;">
            ${otp}
          </div>
          <p style="margin: 20px 0 0; font-size: 12px; color: #747686;">If you did not request this code, you can safely ignore this email.</p>
        </div>
      `;
  await sendTransactionalEmail({ to: email, subject, text, html });
};

const sendOtpSms = async (identifier, otp, email, options = {}) => {
  if (!options.emailOnly && env.MSG91_API_KEY && env.MSG91_TEMPLATE_ID) {
    const response = await fetch('https://control.msg91.com/api/v5/otp', {
      method: 'POST',
      headers: {
        authkey: env.MSG91_API_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        template_id: env.MSG91_TEMPLATE_ID,
        mobile: `91${identifier}`,
        otp,
        sender: env.MSG91_SENDER_ID,
        otp_expiry: Math.ceil(env.OTP_EXPIRY_SECONDS / 60),
      }),
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => '');
      logger.error(`MSG91 OTP send failed (${response.status}): ${errBody}`);
      throw new AppError('Failed to send OTP SMS. Please try again.', 502, ErrorCode.INTERNAL_ERROR);
    }

    const result = await response.json().catch(() => ({}));
    if (result && result.type === 'error') {
      logger.error(`MSG91 API error: ${result.message || 'unknown'}`);
      throw new AppError(result.message || 'Failed to send OTP SMS', 502, ErrorCode.INTERNAL_ERROR);
    }

    logger.info(`OTP SMS sent via MSG91 to 91${identifier}`);
    return { sentVia: 'sms' };
  }

  if (email && hasEmailDelivery()) {
    await sendOtpEmail(email, otp);
    return { sentVia: 'email', maskedEmail: maskEmail(email) };
  }

  if (env.NODE_ENV === 'development' || env.ALLOW_DEV_OTP) {
    logger.info(`[DEV] OTP for ${identifier}: ${otp}`);
    return { sentVia: 'dev', devOtp: otp };
  }

  if (hasEmailDelivery() && !email) {
    throw new AppError(
      'Please enter your email address to receive the verification OTP',
      422,
      ErrorCode.VALIDATION_ERROR,
    );
  }

  throw new AppError(
    'OTP delivery is not configured (set SMTP_USER/SMTP_PASS for Email OTP or MSG91 keys for SMS)',
    503,
    ErrorCode.INTERNAL_ERROR,
  );
};

module.exports = {
  storeOtp,
  verifyOtp,
  checkSendRateLimit,
  recordSendAttempt,
  sendOtpSms,
  sendTransactionalEmail,
  getMailTransporter,
  verifyMailConnection,
  hasEmailDelivery,
  hasSmsDelivery,
};
