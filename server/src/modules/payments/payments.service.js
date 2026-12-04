const { getRazorpayClient } = require('../../config/razorpay');
const { Payment } = require('../../models/Payment.model');
const { PaymentEvent } = require('../../models/PaymentEvent.model');
const { VisitRequest } = require('../../models/VisitRequest.model');
const { Notification } = require('../../models/Notification.model');
const { PaymentType, PaymentStatus, VISIT_FEE_AMOUNT } = require('../../constants/status');
const { Role } = require('../../constants/roles');
const { env } = require('../../config/env');
const { AppError } = require('../../utils/appError.util');
const { ErrorCode } = require('../../constants/errorCodes');
const { generateIdempotencyKey } = require('../../utils/idempotency.util');
const { verifyRazorpaySignature, verifyWebhookSignature } = require('../../utils/payment.util');
const { getPaginationOptions, getPaginationMeta } = require('../../utils/pagination.util');

const createOrderService = async (userId, data) => {
  const idempotencyKey = data.idempotencyKey || generateIdempotencyKey('pay_');

  // Return existing pending/captured payment if idempotencyKey already exists
  const existing = await Payment.findOne({ idempotencyKey });
  if (existing) {
    if (existing.status === PaymentStatus.CAPTURED) {
      throw new AppError('Payment already completed for this request', 409, ErrorCode.PAYMENT_DUPLICATE);
    }
    return existing;
  }

  const amount =
    data.type === PaymentType.VISIT_FEE ? VISIT_FEE_AMOUNT : data.amount;

  const client = getRazorpayClient();
  if (!client) {
    if (env.NODE_ENV === 'development') {
      const devOrderId = `order_dev_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      return Payment.create({
        userId,
        type: data.type,
        amount,
        currency: 'INR',
        status: PaymentStatus.PENDING,
        provider: 'razorpay_dev',
        providerOrderId: devOrderId,
        idempotencyKey,
        refEntityType: data.refEntityType,
        refEntityId: data.refEntityId,
        metadata: { devSimulated: true },
      });
    }
    throw new AppError('Payment gateway is not configured', 503, ErrorCode.PAYMENT_ORDER_FAILED);
  }

  let order;
  try {
    order = await client.orders.create({
      amount: Math.round(amount * 100), // paise
      currency: 'INR',
      receipt: idempotencyKey.slice(0, 40),
      notes: {
        userId: String(userId),
        type: data.type,
        refEntityType: data.refEntityType || '',
        refEntityId: data.refEntityId || '',
      },
    });
  } catch (err) {
    throw new AppError(
      `Failed to create payment order: ${err.message}`,
      502,
      ErrorCode.PAYMENT_ORDER_FAILED,
    );
  }

  const payment = await Payment.create({
    userId,
    type: data.type,
    amount,
    currency: 'INR',
    status: PaymentStatus.PENDING,
    provider: 'razorpay',
    providerOrderId: order.id,
    idempotencyKey,
    refEntityType: data.refEntityType,
    refEntityId: data.refEntityId,
    metadata: { razorpayReceipt: order.receipt },
  });

  return payment;
};

const verifyPaymentService = async (userId, { razorpayOrderId, razorpayPaymentId, razorpaySignature }) => {
  const payment = await Payment.findOne({ providerOrderId: razorpayOrderId, userId });
  if (!payment) {
    throw new AppError('Payment record not found', 404, ErrorCode.NOT_FOUND);
  }

  if (payment.status === PaymentStatus.CAPTURED) {
    return payment;
  }

  const isValid = verifyRazorpaySignature(razorpayOrderId, razorpayPaymentId, razorpaySignature);
  if (!isValid) {
    payment.status = PaymentStatus.FAILED;
    await payment.save();
    throw new AppError('Payment signature verification failed', 400, ErrorCode.PAYMENT_VERIFICATION_FAILED);
  }

  payment.status = PaymentStatus.CAPTURED;
  payment.providerPaymentId = razorpayPaymentId;
  payment.providerSignature = razorpaySignature;
  await payment.save();

  // Append-only event ledger
  const eventKey = `client_verify_${razorpayPaymentId}`;
  await PaymentEvent.updateOne(
    { providerEventId: eventKey },
    {
      $setOnInsert: {
        paymentId: payment._id,
        event: 'payment.verified_client',
        providerEventId: eventKey,
        payload: { razorpayOrderId, razorpayPaymentId },
      },
    },
    { upsert: true },
  );

  // Link to VisitRequest if applicable
  if (payment.refEntityType === 'VisitRequest' && payment.refEntityId) {
    await VisitRequest.findByIdAndUpdate(payment.refEntityId, { paymentId: payment._id });
    await Notification.create({
      userId: payment.userId,
      type: 'PAYMENT_RECEIPT',
      title: '₹9 Visit Fee Paid',
      body: `Your ₹${payment.amount} visit fee payment (${razorpayPaymentId}) is verified.`,
      relatedEntity: { type: 'Payment', id: payment._id },
    });
  }

  return payment;
};

const listMyPaymentsService = async (userId, query) => {
  const options = getPaginationOptions(query);
  const filter = { userId };
  if (query.type) filter.type = query.type;
  if (query.status) filter.status = query.status;

  const [items, total] = await Promise.all([
    Payment.find(filter)
      .sort({ createdAt: -1 })
      .skip((options.page - 1) * options.limit)
      .limit(options.limit),
    Payment.countDocuments(filter),
  ]);

  return { items, meta: getPaginationMeta(total, options) };
};

const getPaymentByIdService = async (paymentId, requester) => {
  const payment = await Payment.findById(paymentId);
  if (!payment) throw new AppError('Payment not found', 404, ErrorCode.NOT_FOUND);

  if (
    String(payment.userId) !== String(requester._id) &&
    requester.role !== Role.ADMIN
  ) {
    throw new AppError('Not authorized to view this payment', 403, ErrorCode.AUTH_FORBIDDEN);
  }

  return payment;
};

const handleRazorpayWebhookService = async (rawBody, signature, payload) => {
  if (!verifyWebhookSignature(rawBody, signature)) {
    throw new AppError('Invalid webhook signature', 400, ErrorCode.PAYMENT_VERIFICATION_FAILED);
  }

  const eventName = payload.event;
  const paymentEntity = payload.payload && payload.payload.payment && payload.payload.payment.entity;
  const refundEntity = payload.payload && payload.payload.refund && payload.payload.refund.entity;

  const orderId = (paymentEntity && paymentEntity.order_id) || (refundEntity && refundEntity.payment_id);
  const providerEventId = `${eventName}_${(paymentEntity && paymentEntity.id) || (refundEntity && refundEntity.id) || Date.now()}`;

  // Idempotency check on PaymentEvent
  const existingEvent = await PaymentEvent.findOne({ providerEventId });
  if (existingEvent) {
    return { skipped: true };
  }

  const payment = paymentEntity
    ? await Payment.findOne({ providerOrderId: orderId })
    : await Payment.findOne({ providerPaymentId: orderId });

  if (!payment) {
    return { ignored: true };
  }

  await PaymentEvent.create({
    paymentId: payment._id,
    event: eventName,
    providerEventId,
    payload,
  });

  if (eventName === 'payment.captured') {
    payment.status = PaymentStatus.CAPTURED;
    payment.providerPaymentId = paymentEntity.id;
    await payment.save();
  } else if (eventName === 'payment.failed') {
    if (payment.status !== PaymentStatus.CAPTURED) {
      payment.status = PaymentStatus.FAILED;
      await payment.save();
    }
  } else if (eventName === 'refund.processed') {
    payment.status = PaymentStatus.REFUNDED;
    await payment.save();
  }

  return { processed: true };
};

module.exports = {
  createOrderService,
  verifyPaymentService,
  listMyPaymentsService,
  getPaymentByIdService,
  handleRazorpayWebhookService,
};
