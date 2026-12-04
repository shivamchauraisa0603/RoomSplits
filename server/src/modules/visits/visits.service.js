const { Property } = require('../../models/Property.model');
const { VisitSlot } = require('../../models/VisitSlot.model');
const { VisitRequest } = require('../../models/VisitRequest.model');
const { Payment } = require('../../models/Payment.model');
const { Notification } = require('../../models/Notification.model');
const {
  VerificationStatus,
  VisitStatus,
  PaymentType,
  PaymentStatus,
  VISIT_FEE_AMOUNT,
} = require('../../constants/status');
const { Role } = require('../../constants/roles');
const { AppError } = require('../../utils/appError.util');
const { ErrorCode } = require('../../constants/errorCodes');
const { generateIdempotencyKey } = require('../../utils/idempotency.util');
const { getPaginationOptions, getPaginationMeta } = require('../../utils/pagination.util');
const { createOrderService, verifyPaymentService } = require('../payments/payments.service');
const { getRazorpayClient } = require('../../config/razorpay');

// ─── Visit Slots ──────────────────────────────────────────────────────────────

const getPropertySlotsService = async (propertyId) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return VisitSlot.find({
    propertyId,
    isActive: true,
    date: { $gte: today },
    $expr: { $lt: ['$currentBookings', '$maxBookings'] },
  }).sort({ date: 1, startTime: 1 });
};

const createSlotService = async (ownerId, propertyId, data) => {
  const property = await Property.findOne({ _id: propertyId, isDeleted: false });
  if (!property) throw new AppError('Property not found', 404, ErrorCode.NOT_FOUND);
  if (String(property.ownerId) !== String(ownerId)) {
    throw new AppError('Not authorized to manage slots for this property', 403, ErrorCode.RESOURCE_NOT_OWNER);
  }

  return VisitSlot.create({
    propertyId,
    ownerId,
    date: data.date,
    startTime: data.startTime,
    endTime: data.endTime,
    maxBookings: data.maxBookings || 5,
  });
};

const updateSlotService = async (ownerId, propertyId, slotId, data) => {
  const slot = await VisitSlot.findOne({ _id: slotId, propertyId });
  if (!slot) throw new AppError('Visit slot not found', 404, ErrorCode.NOT_FOUND);
  if (String(slot.ownerId) !== String(ownerId)) {
    throw new AppError('Not authorized to modify this slot', 403, ErrorCode.RESOURCE_NOT_OWNER);
  }

  Object.assign(slot, data);
  await slot.save();
  return slot;
};

const deleteSlotService = async (ownerId, propertyId, slotId) => {
  const slot = await VisitSlot.findOne({ _id: slotId, propertyId });
  if (!slot) throw new AppError('Visit slot not found', 404, ErrorCode.NOT_FOUND);
  if (String(slot.ownerId) !== String(ownerId)) {
    throw new AppError('Not authorized to delete this slot', 403, ErrorCode.RESOURCE_NOT_OWNER);
  }

  slot.isActive = false;
  await slot.save();
};

// ─── Visit Requests (Student) ─────────────────────────────────────────────────

const createVisitRequestService = async (studentId, data) => {
  const idempotencyKey = data.idempotencyKey || generateIdempotencyKey('visit_');

  const existing = await VisitRequest.findOne({ idempotencyKey }).populate('paymentId');
  if (existing) {
    return { visitRequest: existing, payment: existing.paymentId };
  }

  const property = await Property.findOne({
    _id: data.propertyId,
    isDeleted: false,
    isPublished: true,
    verificationStatus: VerificationStatus.APPROVED,
  });
  if (!property) throw new AppError('Property not found or unavailable', 404, ErrorCode.NOT_FOUND);

  const slot = await VisitSlot.findOne({
    _id: data.slotId,
    propertyId: data.propertyId,
    isActive: true,
  });
  if (!slot) throw new AppError('Visit slot not found or inactive', 404, ErrorCode.NOT_FOUND);
  if (slot.currentBookings >= slot.maxBookings) {
    throw new AppError('Selected visit slot is full', 409, ErrorCode.ALREADY_EXISTS);
  }

  const visitRequest = await VisitRequest.create({
    studentId,
    propertyId: property._id,
    slotId: slot._id,
    status: VisitStatus.PENDING,
    visitFee: VISIT_FEE_AMOUNT,
    idempotencyKey,
  });

  const payment = await createOrderService(studentId, {
    type: PaymentType.VISIT_FEE,
    amount: VISIT_FEE_AMOUNT,
    refEntityType: 'VisitRequest',
    refEntityId: visitRequest._id,
    idempotencyKey: `pay_${idempotencyKey}`,
  });

  visitRequest.paymentId = payment._id;
  await visitRequest.save();

  return { visitRequest, payment };
};

const payVisitService = async (studentId, visitId, paymentData) => {
  const visit = await VisitRequest.findOne({ _id: visitId, studentId });
  if (!visit) throw new AppError('Visit request not found', 404, ErrorCode.NOT_FOUND);

  if (visit.paymentId) {
    const existingPayment = await Payment.findById(visit.paymentId);
    if (existingPayment && existingPayment.status === PaymentStatus.CAPTURED) {
      return { visitRequest: visit, payment: existingPayment };
    }
  }

  const payment = await verifyPaymentService(studentId, paymentData);
  if (visit.paymentId && String(visit.paymentId) !== String(payment._id)) {
    throw new AppError('Payment does not match this visit request', 400, ErrorCode.VALIDATION_ERROR);
  }

  // Reserve slot capacity atomically if not yet reserved
  const slot = await VisitSlot.findOneAndUpdate(
    { _id: visit.slotId, $expr: { $lt: ['$currentBookings', '$maxBookings'] } },
    { $inc: { currentBookings: 1 } },
    { new: true },
  );
  if (!slot) {
    throw new AppError('Visit slot became full', 409, ErrorCode.ALREADY_EXISTS);
  }

  const property = await Property.findById(visit.propertyId).select('ownerId name');
  if (property) {
    await Notification.create({
      userId: property.ownerId,
      type: 'VISIT_REQUEST',
      title: 'New Paid Visit Request',
      body: `A student paid ₹${VISIT_FEE_AMOUNT} to visit "${property.name}". Please confirm or reschedule.`,
      relatedEntity: { type: 'VisitRequest', id: visit._id },
    });
  }

  return { visitRequest: visit, payment };
};

const listMyVisitsService = async (studentId, query) => {
  const options = getPaginationOptions(query);
  const filter = { studentId };

  const [items, total] = await Promise.all([
    VisitRequest.find(filter)
      .populate('propertyId', 'name address city locality')
      .populate('slotId', 'date startTime endTime')
      .populate('paymentId', 'status amount providerOrderId providerPaymentId provider')
      .sort({ createdAt: -1 })
      .skip((options.page - 1) * options.limit)
      .limit(options.limit),
    VisitRequest.countDocuments(filter),
  ]);

  return { items, meta: getPaginationMeta(total, options) };
};

const getVisitByIdService = async (visitId, requester) => {
  const visit = await VisitRequest.findById(visitId)
    .populate('propertyId', 'name address city locality ownerId')
    .populate('slotId', 'date startTime endTime')
    .populate('paymentId', 'status amount providerOrderId providerPaymentId');

  if (!visit) throw new AppError('Visit request not found', 404, ErrorCode.NOT_FOUND);

  const isStudent = String(visit.studentId) === String(requester._id);
  const isOwner =
    visit.propertyId && String(visit.propertyId.ownerId) === String(requester._id);
  const isAdmin = requester.role === Role.ADMIN;

  if (!isStudent && !isOwner && !isAdmin) {
    throw new AppError('Not authorized to view this visit', 403, ErrorCode.AUTH_FORBIDDEN);
  }

  return visit;
};

const cancelVisitService = async (studentId, visitId, reason) => {
  const visit = await VisitRequest.findOne({ _id: visitId, studentId });
  if (!visit) throw new AppError('Visit request not found', 404, ErrorCode.NOT_FOUND);

  if ([VisitStatus.CANCELLED, VisitStatus.COMPLETED].includes(visit.status)) {
    throw new AppError(`Cannot cancel a ${visit.status} visit`, 400, ErrorCode.VALIDATION_ERROR);
  }

  visit.status = VisitStatus.CANCELLED;
  visit.cancellationReason = reason;
  await visit.save();

  // Release slot capacity if payment was captured
  const payment = visit.paymentId ? await Payment.findById(visit.paymentId) : null;
  if (payment && payment.status === PaymentStatus.CAPTURED) {
    await VisitSlot.findByIdAndUpdate(visit.slotId, { $inc: { currentBookings: -1 } });

    const client = getRazorpayClient();
    if (client && payment.providerPaymentId) {
      await client.payments.refund(payment.providerPaymentId, {
        amount: Math.round(payment.amount * 100),
      });
      payment.status = PaymentStatus.REFUNDED;
      await payment.save();
    } else if (payment.provider === 'razorpay_dev') {
      payment.status = PaymentStatus.REFUNDED;
      await payment.save();
    }
  }

  return visit;
};

const rescheduleVisitService = async (studentId, visitId, newSlotId) => {
  const visit = await VisitRequest.findOne({ _id: visitId, studentId });
  if (!visit) throw new AppError('Visit request not found', 404, ErrorCode.NOT_FOUND);

  if ([VisitStatus.CANCELLED, VisitStatus.COMPLETED].includes(visit.status)) {
    throw new AppError(`Cannot reschedule a ${visit.status} visit`, 400, ErrorCode.VALIDATION_ERROR);
  }

  const newSlot = await VisitSlot.findOne({
    _id: newSlotId,
    propertyId: visit.propertyId,
    isActive: true,
    $expr: { $lt: ['$currentBookings', '$maxBookings'] },
  });
  if (!newSlot) {
    throw new AppError('New visit slot is unavailable or full', 404, ErrorCode.NOT_FOUND);
  }

  await VisitSlot.findByIdAndUpdate(visit.slotId, { $inc: { currentBookings: -1 } });
  await VisitSlot.findByIdAndUpdate(newSlot._id, { $inc: { currentBookings: 1 } });

  visit.rescheduledSlotId = newSlot._id;
  visit.slotId = newSlot._id;
  visit.status = VisitStatus.RESCHEDULED;
  await visit.save();

  return visit;
};

// ─── Visit Requests (Owner) ───────────────────────────────────────────────────

const listOwnerVisitsService = async (ownerId, query) => {
  const options = getPaginationOptions(query);
  const properties = await Property.find({ ownerId, isDeleted: false }).select('_id');
  const propertyIds = properties.map((p) => p._id);

  // Only expose visit requests where the ₹9 visit fee has actually been paid
  const paidPaymentIds = await Payment.find({
    type: PaymentType.VISIT_FEE,
    status: { $in: [PaymentStatus.CAPTURED, PaymentStatus.REFUNDED] },
  }).distinct('_id');

  const filter = {
    propertyId: { $in: propertyIds },
    paymentId: { $in: paidPaymentIds },
  };
  if (query.status) filter.status = query.status;

  const [items, total] = await Promise.all([
    VisitRequest.find(filter)
      .populate('studentId', 'name mobile')
      .populate('propertyId', 'name locality')
      .populate('slotId', 'date startTime endTime')
      .populate('paymentId', 'status amount')
      .sort({ createdAt: -1 })
      .skip((options.page - 1) * options.limit)
      .limit(options.limit),
    VisitRequest.countDocuments(filter),
  ]);

  return { items, meta: getPaginationMeta(total, options) };
};

const updateVisitStatusByOwnerService = async (ownerId, visitId, newStatus, reason) => {
  const visit = await VisitRequest.findById(visitId).populate('propertyId', 'ownerId name');
  if (!visit) throw new AppError('Visit request not found', 404, ErrorCode.NOT_FOUND);

  if (!visit.propertyId || String(visit.propertyId.ownerId) !== String(ownerId)) {
    throw new AppError('Not authorized to manage this visit', 403, ErrorCode.RESOURCE_NOT_OWNER);
  }

  const payment = visit.paymentId ? await Payment.findById(visit.paymentId) : null;
  if (!payment || payment.status !== PaymentStatus.CAPTURED) {
    throw new AppError(
      'Cannot manage this visit until the student pays the ₹9 visit fee',
      400,
      ErrorCode.VALIDATION_ERROR,
    );
  }

  visit.status = newStatus;
  if (newStatus === VisitStatus.CANCELLED && reason) {
    visit.cancellationReason = reason;
    await VisitSlot.findByIdAndUpdate(visit.slotId, { $inc: { currentBookings: -1 } });
  }
  if (newStatus === VisitStatus.COMPLETED) {
    visit.visitedAt = new Date();
  }
  await visit.save();

  await Notification.create({
    userId: visit.studentId,
    type: 'VISIT_STATUS_UPDATE',
    title: `Visit ${newStatus}`,
    body: `Your visit to "${visit.propertyId.name}" is now ${newStatus}.`,
    relatedEntity: { type: 'VisitRequest', id: visit._id },
  });

  return visit;
};

module.exports = {
  getPropertySlotsService,
  createSlotService,
  updateSlotService,
  deleteSlotService,
  createVisitRequestService,
  payVisitService,
  listMyVisitsService,
  getVisitByIdService,
  cancelVisitService,
  rescheduleVisitService,
  listOwnerVisitsService,
  updateVisitStatusByOwnerService,
};
