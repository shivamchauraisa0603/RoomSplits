const { env } = require('./env');

const isCashfreeConfigured = () => Boolean(env.CASHFREE_APP_ID && env.CASHFREE_SECRET_KEY);

const getCashfreeMode = () => (env.CASHFREE_ENV === 'production' ? 'production' : 'sandbox');

const getCashfreeBaseUrl = () =>
  getCashfreeMode() === 'production'
    ? 'https://api.cashfree.com/pg'
    : 'https://sandbox.cashfree.com/pg';

const getCashfreeHeaders = () => ({
  'x-client-id': env.CASHFREE_APP_ID,
  'x-client-secret': env.CASHFREE_SECRET_KEY,
  'x-api-version': env.CASHFREE_API_VERSION || '2023-08-01',
  'Content-Type': 'application/json',
});

async function createCashfreeOrder({
  orderId,
  amount,
  customerId,
  customerName,
  customerEmail,
  customerPhone,
  returnUrl,
  notifyUrl,
  orderNote,
}) {
  const safePhone = String(customerPhone || '').replace(/\D/g, '').slice(-10) || '9999999999';
  const payload = {
    order_id: orderId,
    order_amount: Number(Number(amount).toFixed(2)),
    order_currency: 'INR',
    customer_details: {
      customer_id: String(customerId),
      customer_name: customerName || 'Roomsplits User',
      customer_email: customerEmail || 'student@roomsplits.in',
      customer_phone: safePhone,
    },
    ...(orderNote ? { order_note: orderNote } : {}),
    ...(returnUrl || notifyUrl
      ? {
          order_meta: {
            ...(returnUrl ? { return_url: returnUrl } : {}),
            ...(notifyUrl ? { notify_url: notifyUrl } : {}),
          },
        }
      : {}),
  };

  const res = await fetch(`${getCashfreeBaseUrl()}/orders`, {
    method: 'POST',
    headers: getCashfreeHeaders(),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || `Cashfree order creation failed (${res.status})`);
  }
  return data;
}

async function fetchCashfreeOrder(orderId) {
  const res = await fetch(`${getCashfreeBaseUrl()}/orders/${encodeURIComponent(orderId)}`, {
    method: 'GET',
    headers: getCashfreeHeaders(),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || `Cashfree order lookup failed (${res.status})`);
  }
  return data;
}

async function refundCashfreeOrder(orderId, refundAmount, refundId, note) {
  const res = await fetch(
    `${getCashfreeBaseUrl()}/orders/${encodeURIComponent(orderId)}/refunds`,
    {
      method: 'POST',
      headers: getCashfreeHeaders(),
      body: JSON.stringify({
        refund_amount: Number(Number(refundAmount).toFixed(2)),
        refund_id: refundId,
        refund_note: note || 'Roomsplits refund',
      }),
    },
  );
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || `Cashfree refund failed (${res.status})`);
  }
  return data;
}

module.exports = {
  isCashfreeConfigured,
  getCashfreeMode,
  createCashfreeOrder,
  fetchCashfreeOrder,
  refundCashfreeOrder,
};
