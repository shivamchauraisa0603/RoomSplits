const crypto = require('crypto');
const { env } = require('../config/env');

const timingSafeStringCompare = (a, b) => {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
};

/** Verify Razorpay checkout signature (order_id|payment_id) */
const verifyRazorpaySignature = (orderId, paymentId, signature) => {
  if (!env.RAZORPAY_KEY_SECRET) {
    return (
      env.NODE_ENV === 'development' &&
      typeof orderId === 'string' &&
      orderId.startsWith('order_dev_') &&
      typeof signature === 'string' &&
      signature.startsWith('sig_dev_')
    );
  }
  const expected = crypto
    .createHmac('sha256', env.RAZORPAY_KEY_SECRET)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  return timingSafeStringCompare(expected, signature);
};

/** Verify Razorpay webhook signature (x-razorpay-signature) */
const verifyWebhookSignature = (rawBody, signature) => {
  if (!env.RAZORPAY_WEBHOOK_SECRET || !rawBody || !signature) return false;
  const expected = crypto
    .createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET)
    .update(rawBody)
    .digest('hex');
  return timingSafeStringCompare(expected, signature);
};

/** Verify Cashfree PG v3 webhook signature (HMAC-SHA256 base64 of timestamp + rawBody) */
const verifyCashfreeWebhookSignature = (rawBody, signature, timestamp) => {
  if (!env.CASHFREE_SECRET_KEY || !rawBody || !signature || !timestamp) return false;
  const bodyStr = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody);
  const signedPayload = `${timestamp}${bodyStr}`;
  const expected = crypto
    .createHmac('sha256', env.CASHFREE_SECRET_KEY)
    .update(signedPayload)
    .digest('base64');
  return timingSafeStringCompare(expected, String(signature));
};

module.exports = {
  verifyRazorpaySignature,
  verifyWebhookSignature,
  verifyCashfreeWebhookSignature,
};
