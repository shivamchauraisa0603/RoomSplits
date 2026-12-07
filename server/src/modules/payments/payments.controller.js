const {
  createOrderService,
  verifyPaymentService,
  listMyPaymentsService,
  getPaymentByIdService,
  handleRazorpayWebhookService,
  handleCashfreeWebhookService,
} = require('./payments.service');
const { sendSuccess } = require('../../utils/apiResponse.util');

const createOrder = async (req, res, next) => {
  try {
    const payment = await createOrderService(req.user._id, req.body);
    sendSuccess(res, payment, 201);
  } catch (err) {
    next(err);
  }
};

const verifyPayment = async (req, res, next) => {
  try {
    const payment = await verifyPaymentService(req.user._id, req.body);
    sendSuccess(res, payment);
  } catch (err) {
    next(err);
  }
};

const listMyPayments = async (req, res, next) => {
  try {
    const { items, meta } = await listMyPaymentsService(req.user._id, req.query);
    sendSuccess(res, items, 200, meta);
  } catch (err) {
    next(err);
  }
};

const getPaymentById = async (req, res, next) => {
  try {
    const payment = await getPaymentByIdService(req.params.id, req.user);
    sendSuccess(res, payment);
  } catch (err) {
    next(err);
  }
};

const razorpayWebhook = async (req, res, next) => {
  try {
    const signature = req.headers['x-razorpay-signature'];
    const result = await handleRazorpayWebhookService(req.rawBody, signature, req.body);
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
};

const cashfreeWebhook = async (req, res, next) => {
  try {
    const signature = req.headers['x-webhook-signature'];
    const timestamp = req.headers['x-webhook-timestamp'];
    const result = await handleCashfreeWebhookService(req.rawBody, signature, timestamp, req.body);
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
};

module.exports = {
  createOrder,
  verifyPayment,
  listMyPayments,
  getPaymentById,
  razorpayWebhook,
  cashfreeWebhook,
};
