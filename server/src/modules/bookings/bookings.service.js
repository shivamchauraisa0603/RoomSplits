const mongoose = require('mongoose');
const { Booking } = require('../../models/Booking.model');
const { Property } = require('../../models/Property.model');
const { OwnerProfile } = require('../../models/OwnerProfile.model');
const { Deposit } = require('../../models/Deposit.model');
const { DirectPayment } = require('../../models/DirectPayment.model');
const { Notification } = require('../../models/Notification.model');
const {
  VerificationStatus,
  BookingStatus,
  DepositStatus,
  DirectPaymentPurpose,
  DirectPaymentStatus,
} = require('../../constants/status');
const { Role } = require('../../constants/roles');
const { AppError } = require('../../utils/appError.util');
const { ErrorCode } = require('../../constants/errorCodes');
const { uploadToCloudinary, getSignedUrl } = require('../../utils/cloudinary.util');
const { getPaginationOptions, getPaginationMeta } = require('../../utils/pagination.util');
const { recordAuditLog } = require('../../utils/audit.util');

const COMMISSION_RATE = 0.4;

const buildPropertyTrialKey = (property) => {
  const city = String(property.city || '').trim().toLowerCase();
  const pincode = String(property.pincode || '').trim();
  const addr = String(property.address || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 40);
  return `${city}|${pincode}|${addr}`;
};

const formatDirectPayment = (doc) => {
  const obj = doc.toObject ? doc.toObject() : doc;
  return {
    ...obj,
    proofUrl: obj.proofPublicId ? getSignedUrl(obj.proofPublicId) : null,
  };
};

const formatPayoutInfo = (profile) => {
  if (!profile || profile.verificationStatus !== VerificationStatus.APPROVED) return null;
  const acct = profile.bankAccountNumber || '';
  return {
    businessName: profile.businessName || '',
    upiId: profile.upiId || null,
    bankAccountHolder: profile.bankAccountHolder || null,
    bankAccountMasked: acct ? `••••${acct.slice(-4)}` : null,
    bankAccountNumber: acct || null,
    ifscCode: profile.ifscCode || null,
  };
};

const formatBooking = (doc, extra = {}) => {
  const obj = doc.toObject ? doc.toObject() : doc;
  return {
    ...obj,
    agreementUrl: obj.agreementPublicId ? getSignedUrl(obj.agreementPublicId) : null,
    ...extra,
  };
};

const enrichBookings = async (docs) => {
  if (!docs.length) return [];
  const bookingIds = docs.map((d) => d._id);
  const ownerIds = Array.from(
    new Set(docs.map((d) => String(d.ownerId && d.ownerId._id ? d.ownerId._id : d.ownerId)).filter(Boolean)),
  );

  const [profiles, directPayments] = await Promise.all([
    OwnerProfile.find({ userId: { $in: ownerIds } }),
    DirectPayment.find({ bookingId: { $in: bookingIds } }).sort({ createdAt: -1 }),
  ]);

  const profileByUserId = new Map(profiles.map((p) => [String(p.userId), p]));
  const dpsByBooking = new Map();
  for (const dp of directPayments) {
    const key = String(dp.bookingId);
    if (!dpsByBooking.has(key)) dpsByBooking.set(key, []);
    dpsByBooking.get(key).push(formatDirectPayment(dp));
  }

  return docs.map((doc) => {
    const ownerKey = String(doc.ownerId && doc.ownerId._id ? doc.ownerId._id : doc.ownerId);
    const prof = profileByUserId.get(ownerKey);
    return formatBooking(doc, {
      ownerPayout: formatPayoutInfo(prof),
      directPayments: dpsByBooking.get(String(doc._id)) || [],
    });
  });
};

const getBookingQuoteService = async (propertyId, roomType) => {
  if (!propertyId) throw new AppError('propertyId is required', 422, ErrorCode.VALIDATION_ERROR);

  const property = await Property.findOne({
    _id: propertyId,
    isDeleted: false,
    isPublished: true,
    verificationStatus: VerificationStatus.APPROVED,
  });
  if (!property) throw new AppError('Property not found or unavailable', 404, ErrorCode.NOT_FOUND);

  const room = roomType ? property.rooms.find((r) => r.type === roomType) : property.rooms[0];
  if (!room) throw new AppError('Room configuration not found', 404, ErrorCode.NOT_FOUND);

  const ownerProfile = await OwnerProfile.findOne({ userId: property.ownerId });
  const trialKey = buildPropertyTrialKey(property);
  const ownerUsedTrial = Boolean(
    ownerProfile && Array.isArray(ownerProfile.usedFreeTrialKeys) && ownerProfile.usedFreeTrialKeys.includes(trialKey),
  );
  const isFirstFreeEligible =
    !property.freeTrialConsumed && !property.freeTrialBookingId && !ownerUsedTrial;

  const commissionRate = isFirstFreeEligible ? 0 : COMMISSION_RATE;
  const commissionAmount = isFirstFreeEligible ? 0 : Math.round(room.rent * COMMISSION_RATE);
  const ownerDirectDueAmount = (room.rent - commissionAmount) + room.deposit;

  return {
    propertyId: property._id,
    roomType: room.type,
    rentAmount: room.rent,
    depositAmount: room.deposit,
    isCommissionWaived: isFirstFreeEligible,
    commissionRate,
    commissionAmount,
    ownerDirectDueAmount,
    ownerVerifiedPayoutReady: Boolean(
      ownerProfile &&
        ownerProfile.verificationStatus === VerificationStatus.APPROVED &&
        (ownerProfile.upiId || (ownerProfile.bankAccountNumber && ownerProfile.ifscCode)),
    ),
  };
};

const createBookingService = async (studentId, { propertyId, roomType, checkInDate }) => {
  const property = await Property.findOne({
    _id: propertyId,
    isDeleted: false,
    isPublished: true,
    verificationStatus: VerificationStatus.APPROVED,
  });
  if (!property) throw new AppError('Property not found or unavailable', 404, ErrorCode.NOT_FOUND);

  const room = property.rooms.find((r) => r.type === roomType);
  if (!room) {
    throw new AppError(`Room type "${roomType}" not found on this property`, 404, ErrorCode.NOT_FOUND);
  }
  if (room.available <= 0) {
    throw new AppError(`No rooms available for type "${roomType}"`, 409, ErrorCode.ALREADY_EXISTS);
  }

  const ownerProfile = await OwnerProfile.findOne({ userId: property.ownerId });
  if (
    !ownerProfile ||
    ownerProfile.verificationStatus !== VerificationStatus.APPROVED ||
    (!ownerProfile.upiId && !(ownerProfile.bankAccountNumber && ownerProfile.ifscCode))
  ) {
    throw new AppError(
      'Host KYC or verified bank/UPI payout details are pending Admin approval for this property.',
      400,
      ErrorCode.VALIDATION_ERROR,
    );
  }

  const existingActive = await Booking.findOne({
    studentId,
    propertyId,
    status: { $in: [BookingStatus.PENDING, BookingStatus.ACCEPTED, BookingStatus.CHECKED_IN] },
  });
  if (existingActive) {
    throw new AppError('You already have an active or pending booking for this property', 409, ErrorCode.ALREADY_EXISTS);
  }

  const bookingId = new mongoose.Types.ObjectId();
  const trialKey = buildPropertyTrialKey(property);
  const ownerUsedTrial =
    Array.isArray(ownerProfile.usedFreeTrialKeys) && ownerProfile.usedFreeTrialKeys.includes(trialKey);

  // Race-safe atomic reservation of the 1st-student-free slot on this property
  let reservedFreeTrial = null;
  if (!ownerUsedTrial && !property.freeTrialConsumed) {
    reservedFreeTrial = await Property.findOneAndUpdate(
      { _id: property._id, freeTrialConsumed: false, freeTrialBookingId: null },
      { $set: { freeTrialBookingId: bookingId } },
      { new: true },
    );
  }

  const isCommissionWaived = Boolean(reservedFreeTrial);
  const commissionRate = isCommissionWaived ? 0 : COMMISSION_RATE;
  const commissionAmount = isCommissionWaived ? 0 : Math.round(room.rent * COMMISSION_RATE);
  const commissionPaid = isCommissionWaived;
  const ownerDirectDueAmount = (room.rent - commissionAmount) + room.deposit;

  let booking;
  try {
    booking = await Booking.create({
      _id: bookingId,
      studentId,
      propertyId: property._id,
      ownerId: property.ownerId,
      roomType,
      status: BookingStatus.PENDING,
      checkInDate,
      rentAmount: room.rent,
      depositAmount: room.deposit,
      isCommissionWaived,
      commissionRate,
      commissionAmount,
      commissionPaid,
      ownerDirectDueAmount,
      ownerDirectPaid: false,
    });
  } catch (err) {
    if (reservedFreeTrial) {
      await Property.updateOne(
        { _id: property._id, freeTrialBookingId: bookingId, freeTrialConsumed: false },
        { $set: { freeTrialBookingId: null } },
      );
    }
    throw err;
  }

  await Notification.create({
    userId: property.ownerId,
    type: 'BOOKING_REQUEST',
    title: 'New Booking Request',
    body: isCommissionWaived
      ? `A student requested your 1st commission-free "${roomType}" room at "${property.name}".`
      : `A student requested a "${roomType}" room at "${property.name}".`,
    relatedEntity: { type: 'Booking', id: booking._id },
  });

  const [enriched] = await enrichBookings([booking]);
  return enriched;
};

const listMyBookingsService = async (studentId, query) => {
  const options = getPaginationOptions(query);
  const filter = { studentId };
  if (query.status) filter.status = query.status;

  const [items, total] = await Promise.all([
    Booking.find(filter)
      .populate('propertyId', 'name address city locality')
      .sort({ createdAt: -1 })
      .skip((options.page - 1) * options.limit)
      .limit(options.limit),
    Booking.countDocuments(filter),
  ]);

  return {
    items: await enrichBookings(items),
    meta: getPaginationMeta(total, options),
  };
};

const getBookingByIdService = async (bookingId, requester) => {
  const booking = await Booking.findById(bookingId)
    .populate('propertyId', 'name address city locality')
    .populate('studentId', 'name mobile email')
    .populate('ownerId', 'name mobile email');

  if (!booking) throw new AppError('Booking not found', 404, ErrorCode.NOT_FOUND);

  const studentIdStr = String(booking.studentId._id || booking.studentId);
  const ownerIdStr = String(booking.ownerId._id || booking.ownerId);
  const isStudent = studentIdStr === String(requester._id);
  const isOwner = ownerIdStr === String(requester._id);
  const isAdmin = requester.role === Role.ADMIN;

  if (!isStudent && !isOwner && !isAdmin) {
    throw new AppError('Not authorized to view this booking', 403, ErrorCode.AUTH_FORBIDDEN);
  }

  const [enriched] = await enrichBookings([booking]);
  return enriched;
};

const releaseTrialSlotIfUnconsumed = async (booking) => {
  if (!booking.isCommissionWaived) return;
  await Property.updateOne(
    { _id: booking.propertyId, freeTrialBookingId: booking._id, freeTrialConsumed: false },
    { $set: { freeTrialBookingId: null } },
  );
};

const cancelBookingService = async (studentId, bookingId) => {
  const booking = await Booking.findOne({ _id: bookingId, studentId });
  if (!booking) throw new AppError('Booking not found', 404, ErrorCode.NOT_FOUND);

  if (![BookingStatus.PENDING, BookingStatus.ACCEPTED].includes(booking.status)) {
    throw new AppError(
      `Cannot cancel a booking in "${booking.status}" status`,
      400,
      ErrorCode.VALIDATION_ERROR,
    );
  }

  const wasAccepted = booking.status === BookingStatus.ACCEPTED;
  booking.status = BookingStatus.CANCELLED;
  await booking.save();

  if (wasAccepted) {
    await Property.updateOne(
      { _id: booking.propertyId, 'rooms.type': booking.roomType },
      { $inc: { 'rooms.$.available': 1 } },
    );
  } else {
    await releaseTrialSlotIfUnconsumed(booking);
  }

  await Notification.create({
    userId: booking.ownerId,
    type: 'BOOKING_CANCELLED',
    title: 'Booking Cancelled',
    body: 'A student has cancelled their booking request.',
    relatedEntity: { type: 'Booking', id: booking._id },
  });

  const [enriched] = await enrichBookings([booking]);
  return enriched;
};

const listOwnerBookingsService = async (ownerId, query) => {
  const options = getPaginationOptions(query);
  const filter = { ownerId };
  if (query.status) filter.status = query.status;

  const [items, total] = await Promise.all([
    Booking.find(filter)
      .populate('studentId', 'name mobile email')
      .populate('propertyId', 'name locality city')
      .sort({ createdAt: -1 })
      .skip((options.page - 1) * options.limit)
      .limit(options.limit),
    Booking.countDocuments(filter),
  ]);

  return {
    items: await enrichBookings(items),
    meta: getPaginationMeta(total, options),
  };
};

const acceptBookingService = async (ownerId, bookingId) => {
  const booking = await Booking.findOne({ _id: bookingId, ownerId });
  if (!booking) throw new AppError('Booking not found', 404, ErrorCode.NOT_FOUND);

  if (booking.status !== BookingStatus.PENDING) {
    throw new AppError('Only pending bookings can be accepted', 400, ErrorCode.VALIDATION_ERROR);
  }

  if (booking.commissionAmount > 0 && !booking.commissionPaid) {
    throw new AppError(
      `Student must complete the ₹${booking.commissionAmount} booking confirmation fee first before you accept.`,
      400,
      ErrorCode.VALIDATION_ERROR,
    );
  }

  // Atomically decrement available room count
  const updatedProperty = await Property.findOneAndUpdate(
    {
      _id: booking.propertyId,
      rooms: { $elemMatch: { type: booking.roomType, available: { $gt: 0 } } },
    },
    {
      $inc: { 'rooms.$.available': -1 },
      ...(booking.isCommissionWaived ? { $set: { freeTrialConsumed: true } } : {}),
    },
    { new: true },
  );

  if (!updatedProperty) {
    throw new AppError('No rooms available for this room type', 409, ErrorCode.ALREADY_EXISTS);
  }

  if (booking.isCommissionWaived) {
    const trialKey = buildPropertyTrialKey(updatedProperty);
    await OwnerProfile.updateOne(
      { userId: ownerId },
      { $addToSet: { usedFreeTrialKeys: trialKey } },
    );
  }

  booking.status = BookingStatus.ACCEPTED;
  await booking.save();

  // Initialize Deposit Protection record
  await Deposit.updateOne(
    { bookingId: booking._id },
    {
      $setOnInsert: {
        bookingId: booking._id,
        studentId: booking.studentId,
        ownerId: booking.ownerId,
        amount: booking.depositAmount,
        status: DepositStatus.HELD,
      },
    },
    { upsert: true },
  );

  await Notification.create({
    userId: booking.studentId,
    type: 'BOOKING_ACCEPTED',
    title: 'Booking Accepted',
    body: `Your booking for "${updatedProperty.name}" (${booking.roomType}) is accepted. Please pay ₹${booking.ownerDirectDueAmount} directly to the owner and submit your UTR.`,
    relatedEntity: { type: 'Booking', id: booking._id },
  });

  const [enriched] = await enrichBookings([booking]);
  return enriched;
};

const rejectBookingService = async (ownerId, bookingId, reason) => {
  const booking = await Booking.findOne({ _id: bookingId, ownerId });
  if (!booking) throw new AppError('Booking not found', 404, ErrorCode.NOT_FOUND);

  if (booking.status !== BookingStatus.PENDING) {
    throw new AppError('Only pending bookings can be rejected', 400, ErrorCode.VALIDATION_ERROR);
  }

  booking.status = BookingStatus.REJECTED;
  booking.rejectionReason = reason;
  await booking.save();

  await releaseTrialSlotIfUnconsumed(booking);

  await Notification.create({
    userId: booking.studentId,
    type: 'BOOKING_REJECTED',
    title: 'Booking Rejected',
    body: reason || 'Your booking request was declined by the owner.',
    relatedEntity: { type: 'Booking', id: booking._id },
  });

  const [enriched] = await enrichBookings([booking]);
  return enriched;
};

const checkInBookingService = async (ownerId, bookingId) => {
  const booking = await Booking.findOne({ _id: bookingId, ownerId });
  if (!booking) throw new AppError('Booking not found', 404, ErrorCode.NOT_FOUND);

  if (booking.status !== BookingStatus.ACCEPTED) {
    throw new AppError('Only accepted bookings can be checked in', 400, ErrorCode.VALIDATION_ERROR);
  }

  if (booking.commissionAmount > 0 && !booking.commissionPaid) {
    throw new AppError('Roomsplits booking confirmation fee is not paid yet', 400, ErrorCode.VALIDATION_ERROR);
  }

  if (!booking.ownerDirectPaid) {
    throw new AppError(
      'Confirm receipt of the student move-in direct UPI/bank payment before marking Checked In',
      400,
      ErrorCode.VALIDATION_ERROR,
    );
  }

  booking.status = BookingStatus.CHECKED_IN;
  if (!booking.checkInDate) booking.checkInDate = new Date();
  await booking.save();

  await Notification.create({
    userId: booking.studentId,
    type: 'BOOKING_CHECKED_IN',
    title: 'Checked In',
    body: 'Your move-in has been confirmed by the owner.',
    relatedEntity: { type: 'Booking', id: booking._id },
  });

  const [enriched] = await enrichBookings([booking]);
  return enriched;
};

const checkOutBookingService = async (ownerId, bookingId) => {
  const booking = await Booking.findOne({ _id: bookingId, ownerId });
  if (!booking) throw new AppError('Booking not found', 404, ErrorCode.NOT_FOUND);

  if (booking.status !== BookingStatus.CHECKED_IN) {
    throw new AppError('Only checked-in bookings can be checked out', 400, ErrorCode.VALIDATION_ERROR);
  }

  booking.status = BookingStatus.COMPLETED;
  booking.checkOutDate = new Date();
  await booking.save();

  await Property.updateOne(
    { _id: booking.propertyId, 'rooms.type': booking.roomType },
    { $inc: { 'rooms.$.available': 1 } },
  );

  await Notification.create({
    userId: booking.studentId,
    type: 'BOOKING_COMPLETED',
    title: 'Checked Out',
    body: 'Your stay has been marked completed. You can now review deposit settlement and leave a review.',
    relatedEntity: { type: 'Booking', id: booking._id },
  });

  const [enriched] = await enrichBookings([booking]);
  return enriched;
};

const uploadAgreementService = async (ownerId, bookingId, file) => {
  const booking = await Booking.findOne({ _id: bookingId, ownerId });
  if (!booking) throw new AppError('Booking not found', 404, ErrorCode.NOT_FOUND);

  if (!file) {
    throw new AppError('Agreement file is required', 422, ErrorCode.VALIDATION_ERROR);
  }

  const uploaded = await uploadToCloudinary(
    file.buffer,
    `accommodation/private/bookings/${bookingId}/agreements`,
    true,
  );

  booking.agreementPublicId = uploaded.publicId;
  await booking.save();

  await Notification.create({
    userId: booking.studentId,
    type: 'AGREEMENT_UPLOADED',
    title: 'Rental Agreement Available',
    body: 'Your rental agreement has been uploaded and is ready to view.',
    relatedEntity: { type: 'Booking', id: booking._id },
  });

  const [enriched] = await enrichBookings([booking]);
  return enriched;
};

// ─── Direct Student -> Owner Payment & UTR Verification ───────────────────────

const listDirectPaymentsForBookingService = async (bookingId, requester) => {
  const booking = await Booking.findById(bookingId);
  if (!booking) throw new AppError('Booking not found', 404, ErrorCode.NOT_FOUND);

  const isStudent = String(booking.studentId) === String(requester._id);
  const isOwner = String(booking.ownerId) === String(requester._id);
  const isAdmin = requester.role === Role.ADMIN;
  if (!isStudent && !isOwner && !isAdmin) {
    throw new AppError('Not authorized', 403, ErrorCode.AUTH_FORBIDDEN);
  }

  const items = await DirectPayment.find({ bookingId }).sort({ createdAt: -1 });
  return items.map(formatDirectPayment);
};

const submitDirectPaymentService = async (studentId, bookingId, data, file, req) => {
  const booking = await Booking.findOne({ _id: bookingId, studentId });
  if (!booking) throw new AppError('Booking not found', 404, ErrorCode.NOT_FOUND);

  if ([BookingStatus.REJECTED, BookingStatus.CANCELLED].includes(booking.status)) {
    throw new AppError(`Cannot log payment for a ${booking.status} booking`, 400, ErrorCode.VALIDATION_ERROR);
  }

  if (booking.commissionAmount > 0 && !booking.commissionPaid) {
    throw new AppError(
      `Complete the ₹${booking.commissionAmount} booking confirmation fee first before submitting direct payment UTR.`,
      400,
      ErrorCode.VALIDATION_ERROR,
    );
  }

  const ownerProfile = await OwnerProfile.findOne({ userId: booking.ownerId });
  if (!ownerProfile || ownerProfile.verificationStatus !== VerificationStatus.APPROVED) {
    throw new AppError('Owner payout profile is not Admin-verified', 400, ErrorCode.VALIDATION_ERROR);
  }

  let amount;
  if (data.purpose === DirectPaymentPurpose.MOVE_IN) {
    amount = booking.ownerDirectDueAmount || (booking.rentAmount - booking.commissionAmount) + booking.depositAmount;
    const existingMoveIn = await DirectPayment.findOne({
      bookingId: booking._id,
      purpose: DirectPaymentPurpose.MOVE_IN,
      status: { $in: [DirectPaymentStatus.SUBMITTED_UTR, DirectPaymentStatus.OWNER_CONFIRMED] },
    });
    if (existingMoveIn) {
      throw new AppError(
        'Move-in direct payment UTR is already submitted or confirmed for this booking.',
        409,
        ErrorCode.ALREADY_EXISTS,
      );
    }
  } else if (data.purpose === DirectPaymentPurpose.MONTHLY_RENT) {
    if (!data.billingMonth) {
      throw new AppError('Billing month (YYYY-MM) is required for monthly rent', 422, ErrorCode.VALIDATION_ERROR);
    }
    const existingMonth = await DirectPayment.findOne({
      bookingId: booking._id,
      purpose: DirectPaymentPurpose.MONTHLY_RENT,
      billingMonth: data.billingMonth,
      status: { $in: [DirectPaymentStatus.SUBMITTED_UTR, DirectPaymentStatus.OWNER_CONFIRMED] },
    });
    if (existingMonth) {
      throw new AppError(
        `Rent payment for ${data.billingMonth} is already submitted or confirmed.`,
        409,
        ErrorCode.ALREADY_EXISTS,
      );
    }
    amount = booking.rentAmount;
  } else {
    if (!data.amount || data.amount <= 0) {
      throw new AppError('Valid amount is required', 422, ErrorCode.VALIDATION_ERROR);
    }
    amount = data.amount;
  }

  const duplicateUtr = await DirectPayment.findOne({ utrNumber: data.utrNumber });
  if (duplicateUtr) {
    throw new AppError(
      'This UTR / Transaction Reference has already been submitted on Roomsplits.',
      409,
      ErrorCode.ALREADY_EXISTS,
    );
  }

  let proofPublicId;
  if (file) {
    const uploaded = await uploadToCloudinary(
      file.buffer,
      `accommodation/private/bookings/${bookingId}/direct_payments`,
      true,
    );
    proofPublicId = uploaded.publicId;
  }

  const directPayment = await DirectPayment.create({
    bookingId: booking._id,
    propertyId: booking.propertyId,
    studentId,
    ownerId: booking.ownerId,
    purpose: data.purpose,
    billingMonth: data.billingMonth,
    amount,
    ownerUpiId: ownerProfile.upiId || ownerProfile.bankAccountNumber || '',
    utrNumber: data.utrNumber,
    proofPublicId,
    status: DirectPaymentStatus.SUBMITTED_UTR,
    studentNote: data.studentNote,
  });

  await Promise.all([
    recordAuditLog({
      actorId: studentId,
      action: 'DIRECT_PAYMENT_SUBMITTED',
      targetType: 'DirectPayment',
      targetId: directPayment._id,
      metadata: {
        bookingId: booking._id,
        purpose: data.purpose,
        amount,
        utrNumber: data.utrNumber,
      },
      req,
    }),
    Notification.create({
      userId: booking.ownerId,
      type: 'DIRECT_PAYMENT_SUBMITTED',
      title: 'Direct Payment UTR Submitted',
      body: `Student submitted ₹${amount} direct payment (UTR: ${data.utrNumber}). Check your bank/UPI app and confirm receipt.`,
      relatedEntity: { type: 'Booking', id: booking._id },
    }),
  ]);

  return formatDirectPayment(directPayment);
};

const confirmDirectPaymentService = async (ownerId, directPaymentId, note, req) => {
  const dp = await DirectPayment.findOne({ _id: directPaymentId, ownerId });
  if (!dp) throw new AppError('Direct payment record not found', 404, ErrorCode.NOT_FOUND);

  if (dp.status === DirectPaymentStatus.OWNER_CONFIRMED) {
    return formatDirectPayment(dp);
  }

  dp.status = DirectPaymentStatus.OWNER_CONFIRMED;
  dp.ownerNote = note || 'Payment verified in bank/UPI';
  dp.confirmedAt = new Date();
  dp.confirmedBy = ownerId;
  await dp.save();

  if (dp.purpose === DirectPaymentPurpose.MOVE_IN) {
    await Booking.findByIdAndUpdate(dp.bookingId, { $set: { ownerDirectPaid: true } });
  }

  await Promise.all([
    recordAuditLog({
      actorId: ownerId,
      action: 'DIRECT_PAYMENT_CONFIRMED',
      targetType: 'DirectPayment',
      targetId: dp._id,
      metadata: { bookingId: dp.bookingId, amount: dp.amount, utrNumber: dp.utrNumber },
      req,
    }),
    Notification.create({
      userId: dp.studentId,
      type: 'DIRECT_PAYMENT_CONFIRMED',
      title: 'Owner Confirmed Direct Payment',
      body: `Your ₹${dp.amount} direct payment (UTR: ${dp.utrNumber}) was confirmed received by the host.`,
      relatedEntity: { type: 'Booking', id: dp.bookingId },
    }),
  ]);

  return formatDirectPayment(dp);
};

const flagDirectPaymentService = async (ownerId, directPaymentId, reason, req) => {
  const dp = await DirectPayment.findOne({ _id: directPaymentId, ownerId });
  if (!dp) throw new AppError('Direct payment record not found', 404, ErrorCode.NOT_FOUND);

  if (dp.status === DirectPaymentStatus.OWNER_CONFIRMED) {
    throw new AppError('Confirmed payment cannot be flagged', 400, ErrorCode.VALIDATION_ERROR);
  }

  dp.status = DirectPaymentStatus.MISMATCH_FLAGGED;
  dp.ownerNote = reason;
  await dp.save();

  await Promise.all([
    recordAuditLog({
      actorId: ownerId,
      action: 'DIRECT_PAYMENT_FLAGGED',
      targetType: 'DirectPayment',
      targetId: dp._id,
      metadata: { bookingId: dp.bookingId, amount: dp.amount, utrNumber: dp.utrNumber, reason },
      req,
    }),
    Notification.create({
      userId: dp.studentId,
      type: 'DIRECT_PAYMENT_FLAGGED',
      title: 'Direct Payment Flagged by Host',
      body: `Host flagged UTR ${dp.utrNumber}: "${reason}". Please re-check UTR or open a support ticket with your bank statement.`,
      relatedEntity: { type: 'Booking', id: dp.bookingId },
    }),
  ]);

  return formatDirectPayment(dp);
};

module.exports = {
  getBookingQuoteService,
  createBookingService,
  listMyBookingsService,
  getBookingByIdService,
  cancelBookingService,
  listOwnerBookingsService,
  acceptBookingService,
  rejectBookingService,
  checkInBookingService,
  checkOutBookingService,
  uploadAgreementService,
  listDirectPaymentsForBookingService,
  submitDirectPaymentService,
  confirmDirectPaymentService,
  flagDirectPaymentService,
};
