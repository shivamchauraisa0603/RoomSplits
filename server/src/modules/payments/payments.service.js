const { getRazorpayClient } = require('../../config/razorpay');
const {
  isCashfreeConfigured,
  getCashfreeMode,
  createCashfreeOrder,
  fetchCashfreeOrder,
  refundCashfreeOrder,
} = require('../../config/cashfree');
const { User } = require('../../models/User.model');
const { Booking } = require('../../models/Booking.model');
const { Property } = require('../../models/Property.model');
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
const {
  verifyRazorpaySignature,
  verifyWebhookSignature,
  verifyCashfreeWebhookSignature,
} = require('../../utils/payment.util');
const { getPaginationOptions, getPaginationMeta } = require('../../utils/pagination.util');

const resolveAuthoritativeAmount = async (userId, data) => {
  if (data.type === PaymentType.VISIT_FEE) {
    return VISIT_FEE_AMOUNT;
  }

  if (data.type === PaymentType.BOOKING_TOKEN) {
    if (data.refEntityType !== 'Booking' || !data.refEntityId) {
      throw new AppError('Booking reference is required for booking confirmation token', 422, ErrorCode.VALIDATION_ERROR);
    }
    const booking = await Booking.findOne({ _id: data.refEntityId, studentId: userId });
    if (!booking) {
      throw new AppError('Booking not found', 404, ErrorCode.NOT_FOUND);
    }
    if (booking.commissionAmount <= 0 || booking.isCommissionWaived) {
      throw new AppError('This 1st hostel booking is commission-free (₹0 token required)', 400, ErrorCode.VALIDATION_ERROR);
    }
    if (booking.commissionPaid) {
      throw new AppError('Booking confirmation fee is already paid', 409, ErrorCode.PAYMENT_DUPLICATE);
    }
    return booking.commissionAmount;
  }

  if (!data.amount || data.amount <= 0) {
    throw new AppError('Valid payment amount is required', 422, ErrorCode.VALIDATION_ERROR);
  }
  return data.amount;
};

const markPaymentCaptured = async (payment, { externalPaymentId, signature, eventName, eventId, payload }) => {
  const captured = await Payment.findOneAndUpdate(
    { _id: payment._id, status: { $ne: PaymentStatus.CAPTURED } },
    {
      $set: {
        status: PaymentStatus.CAPTURED,
        ...(externalPaymentId ? { providerPaymentId: externalPaymentId } : {}),
        ...(signature ? { providerSignature: signature } : {}),
      },
    },
    { new: true },
  );

  const finalPayment = captured || (await Payment.findById(payment._id));

  if (eventId) {
    await PaymentEvent.updateOne(
      { providerEventId: eventId },
      {
        $setOnInsert: {
          paymentId: payment._id,
          event: eventName || 'payment.captured',
          providerEventId: eventId,
          payload: payload || {},
        },
      },
      { upsert: true },
    );
  }

  if (!captured) {
    return finalPayment;
  }

  if (finalPayment.refEntityType === 'VisitRequest' && finalPayment.refEntityId) {
    await VisitRequest.findByIdAndUpdate(finalPayment.refEntityId, { paymentId: finalPayment._id });
    await Notification.create({
      userId: finalPayment.userId,
      type: 'PAYMENT_RECEIPT',
      title: '₹9 Visit Fee Paid',
      body: `Your ₹${finalPayment.amount} visit fee payment (${externalPaymentId || finalPayment.providerOrderId}) is verified.`,
      relatedEntity: { type: 'Payment', id: finalPayment._id },
    });
  } else if (
    finalPayment.type === PaymentType.BOOKING_TOKEN &&
    finalPayment.refEntityType === 'Booking' &&
    finalPayment.refEntityId
  ) {
    const booking = await Booking.findByIdAndUpdate(
      finalPayment.refEntityId,
      {
        $set: {
          commissionPaid: true,
          commissionPaymentId: finalPayment._id,
        },
      },
      { new: true },
    );

    if (booking) {
      const prop = await Property.findById(booking.propertyId).select('name');
      await Promise.all([
        Notification.create({
          userId: finalPayment.userId,
          type: 'PAYMENT_RECEIPT',
          title: 'Booking Confirmation Fee Paid',
          body: `Your ₹${finalPayment.amount} booking confirmation fee for "${prop?.name || 'residence'}" is verified. Proceed to pay the owner directly at move-in.`,
          relatedEntity: { type: 'Booking', id: booking._id },
        }),
        Notification.create({
          userId: booking.ownerId,
          type: 'BOOKING_TOKEN_PAID',
          title: 'Booking Token Confirmed',
          body: `Student paid the ₹${finalPayment.amount} Roomsplits confirmation fee for "${prop?.name || 'property'}". You can now accept the booking.`,
          relatedEntity: { type: 'Booking', id: booking._id },
        }),
      ]);
    }
  }

  return finalPayment;
};

const createOrderService = async (userId, data) => {
  const idempotencyKey = data.idempotencyKey || generateIdempotencyKey('pay_');

  const existing = await Payment.findOne({ idempotencyKey });
  if (existing) {
    if (existing.status === PaymentStatus.CAPTURED) {
      throw new AppError('Payment already completed for this request', 409, ErrorCode.PAYMENT_DUPLICATE);
    }
    return existing;
  }

  const amount = await resolveAuthoritativeAmount(userId, data);

  // 1. Primary Gateway: Cashfree PG v3
  if (isCashfreeConfigured()) {
    const customer = await User.findById(userId).select('name email mobile');
    const cfOrderId = `cf_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const baseFrontend = env.FRONTEND_URL.split(',')[0].trim().replace(/\/$/, '');

    let cfOrder;
    try {
      cfOrder = await createCashfreeOrder({
        orderId: cfOrderId,
        amount,
        customerId: userId,
        customerName: customer?.name || 'Roomsplits Student',
        customerEmail: customer?.email || 'student@roomsplits.in',
        customerPhone: customer?.mobile || '9999999999',
        returnUrl: `${baseFrontend}/tenancy?cf_order_id={order_id}`,
        orderNote: `${data.type}:${data.refEntityType || ''}:${data.refEntityId || ''}`,
      });
    } catch (err) {
      throw new AppError(`Cashfree order creation failed: ${err.message}`, 502, ErrorCode.PAYMENT_ORDER_FAILED);
    }

    return Payment.create({
      userId,
      type: data.type,
      amount,
      currency: 'INR',
      status: PaymentStatus.PENDING,
      provider: 'cashfree',
      providerOrderId: cfOrder.order_id || cfOrderId,
      idempotencyKey,
      refEntityType: data.refEntityType,
      refEntityId: data.refEntityId,
      metadata: {
        paymentSessionId: cfOrder.payment_session_id,
        cashfreeMode: getCashfreeMode(),
      },
    });
  }

  // 2. Fallback Gateway: Razorpay
  const client = getRazorpayClient();
  if (client) {
    let order;
    try {
      order = await client.orders.create({
        amount: Math.round(amount * 100),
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
      const msg = (err && err.error && err.error.description) || err.message || 'Razorpay gateway error';
      throw new AppError(`Failed to create payment order: ${msg}`, 502, ErrorCode.PAYMENT_ORDER_FAILED);
    }

    return Payment.create({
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
  }

  // 3. Development Simulated Fallback (when no PG keys are configured)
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
};

const verifyPaymentService = async (userId, body) => {
  const orderId = body.cashfreeOrderId || body.providerOrderId || body.razorpayOrderId;
  const payment = await Payment.findOne({ providerOrderId: orderId, userId });
  if (!payment) {
    throw new AppError('Payment record not found', 404, ErrorCode.NOT_FOUND);
  }

  if (payment.status === PaymentStatus.CAPTURED) {
    return payment;
  }

  if (payment.provider === 'cashfree') {
    const cfOrder = await fetchCashfreeOrder(payment.providerOrderId);
    if (cfOrder.order_status !== 'PAID' || Number(cfOrder.order_amount) < Number(payment.amount)) {
      throw new AppError(
        `Cashfree payment status is "${cfOrder.order_status}". Complete payment to proceed.`,
        400,
        ErrorCode.PAYMENT_VERIFICATION_FAILED,
      );
    }
    return markPaymentCaptured(payment, {
      externalPaymentId: cfOrder.cf_order_id ? String(cfOrder.cf_order_id) : payment.providerOrderId,
      eventName: 'cashfree.verified_server',
      eventId: `cf_verify_${payment.providerOrderId}`,
      payload: { order_status: cfOrder.order_status, order_amount: cfOrder.order_amount },
    });
  }

  const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = body;
  const isValid = verifyRazorpaySignature(razorpayOrderId, razorpayPaymentId, razorpaySignature);
  if (!isValid) {
    payment.status = PaymentStatus.FAILED;
    await payment.save();
    throw new AppError('Payment signature verification failed', 400, ErrorCode.PAYMENT_VERIFICATION_FAILED);
  }

  return markPaymentCaptured(payment, {
    externalPaymentId: razorpayPaymentId,
    signature: razorpaySignature,
    eventName: 'payment.verified_client',
    eventId: `client_verify_${razorpayPaymentId}`,
    payload: { razorpayOrderId, razorpayPaymentId },
  });
};

const processGatewayRefund = async (payment, note = 'Roomsplits automated refund') => {
  if (!payment || payment.status !== PaymentStatus.CAPTURED) return false;

  if (payment.provider === 'cashfree' && payment.providerOrderId) {
    await refundCashfreeOrder(
      payment.providerOrderId,
      payment.amount,
      `ref_${payment._id}_${Date.now()}`,
      note,
    );
    payment.status = PaymentStatus.REFUNDED;
    await payment.save();
    return true;
  }

  const client = getRazorpayClient();
  if (client && payment.providerPaymentId) {
    await client.payments.refund(payment.providerPaymentId, {
      amount: Math.round(payment.amount * 100),
    });
    payment.status = PaymentStatus.REFUNDED;
    await payment.save();
    return true;
  }

  if (payment.provider === 'razorpay_dev') {
    payment.status = PaymentStatus.REFUNDED;
    await payment.save();
    return true;
  }

  return false;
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

  if (String(payment.userId) !== String(requester._id) && requester.role !== Role.ADMIN) {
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

  const existingEvent = await PaymentEvent.findOne({ providerEventId });
  if (existingEvent) return { skipped: true };

  const payment = paymentEntity
    ? await Payment.findOne({ providerOrderId: orderId })
    : await Payment.findOne({ providerPaymentId: orderId });

  if (!payment) return { ignored: true };

  if (eventName === 'payment.captured') {
    await markPaymentCaptured(payment, {
      externalPaymentId: paymentEntity.id,
      eventName,
      eventId: providerEventId,
      payload,
    });
  } else {
    await PaymentEvent.create({ paymentId: payment._id, event: eventName, providerEventId, payload });
    if (eventName === 'payment.failed' && payment.status !== PaymentStatus.CAPTURED) {
      payment.status = PaymentStatus.FAILED;
      await payment.save();
    } else if (eventName === 'refund.processed') {
      payment.status = PaymentStatus.REFUNDED;
      await payment.save();
    }
  }

  return { processed: true };
};

const handleCashfreeWebhookService = async (rawBody, signature, timestamp, payload) => {
  if (!verifyCashfreeWebhookSignature(rawBody, signature, timestamp)) {
    throw new AppError('Invalid Cashfree webhook signature', 400, ErrorCode.PAYMENT_VERIFICATION_FAILED);
  }

  const eventType = payload.type || 'CASHFREE_EVENT';
  const orderObj = payload.data && payload.data.order;
  const paymentObj = payload.data && payload.data.payment;
  const orderId = orderObj && orderObj.order_id;
  if (!orderId) return { ignored: true };

  const providerEventId = `cf_${eventType}_${orderId}_${(paymentObj && paymentObj.cf_payment_id) || payload.event_time || ''}`;
  const existingEvent = await PaymentEvent.findOne({ providerEventId });
  if (existingEvent) return { skipped: true };

  const payment = await Payment.findOne({ providerOrderId: orderId });
  if (!payment) return { ignored: true };

  const paymentStatus = paymentObj && paymentObj.payment_status;
  if (eventType === 'PAYMENT_SUCCESS_WEBHOOK' && paymentStatus === 'SUCCESS') {
    await markPaymentCaptured(payment, {
      externalPaymentId: String(paymentObj.cf_payment_id || orderId),
      eventName: eventType,
      eventId: providerEventId,
      payload,
    });
  } else {
    await PaymentEvent.create({ paymentId: payment._id, event: eventType, providerEventId, payload });
    if (eventType === 'PAYMENT_FAILED_WEBHOOK' && payment.status !== PaymentStatus.CAPTURED) {
      payment.status = PaymentStatus.FAILED;
      await payment.save();
    }
  }

  return { processed: true };
};

module.exports = {
  createOrderService,
  verifyPaymentService,
  processGatewayRefund,
  listMyPaymentsService,
  getPaymentByIdService,
  handleRazorpayWebhookService,
  handleCashfreeWebhookService,
};
