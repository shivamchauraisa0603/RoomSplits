const { User } = require('../../models/User.model');
const { OwnerProfile } = require('../../models/OwnerProfile.model');
const { Property } = require('../../models/Property.model');
const { VisitRequest } = require('../../models/VisitRequest.model');
const { Booking } = require('../../models/Booking.model');
const { Payment } = require('../../models/Payment.model');
const { DirectPayment } = require('../../models/DirectPayment.model');
const { Deposit } = require('../../models/Deposit.model');
const { SupportTicket } = require('../../models/SupportTicket.model');
const { Review } = require('../../models/Review.model');
const { AuditLog } = require('../../models/AuditLog.model');
const { PlatformSetting } = require('../../models/PlatformSetting.model');
const { Notification } = require('../../models/Notification.model');
const {
  VerificationStatus,
  DepositStatus,
  PaymentStatus,
  TicketStatus,
} = require('../../constants/status');
const { formatDeposit } = require('../deposits/deposits.service');
const { formatTicket } = require('../support/support.service');
const { formatProperty } = require('../properties/properties.service');
const { AppError } = require('../../utils/appError.util');
const { ErrorCode } = require('../../constants/errorCodes');
const { getSignedUrl } = require('../../utils/cloudinary.util');
const { getPaginationOptions, getPaginationMeta } = require('../../utils/pagination.util');
const { recordAuditLog } = require('../../utils/audit.util');
const { sendPropertyApprovedEmail } = require('../../utils/email.util');
const { logger } = require('../../utils/logger.util');
const redis = require('../../config/redis');

const getDashboardStatsService = async () => {
  const [
    totalUsers,
    totalProperties,
    pendingOwnerVerifications,
    pendingProperties,
    totalVisits,
    totalBookings,
    paymentExceptions,
    disputedDeposits,
    openTickets,
  ] = await Promise.all([
    User.countDocuments(),
    Property.countDocuments({ isDeleted: false }),
    OwnerProfile.countDocuments({ verificationStatus: VerificationStatus.PENDING }),
    Property.countDocuments({ isDeleted: false, verificationStatus: VerificationStatus.PENDING }),
    VisitRequest.countDocuments(),
    Booking.countDocuments(),
    Payment.countDocuments({ status: { $in: [PaymentStatus.PENDING, PaymentStatus.FAILED] } }),
    Deposit.countDocuments({ status: DepositStatus.DISPUTED }),
    SupportTicket.countDocuments({ status: { $in: [TicketStatus.OPEN, TicketStatus.IN_PROGRESS] } }),
  ]);

  return {
    totalUsers,
    totalProperties,
    pendingOwnerVerifications,
    pendingProperties,
    totalVisits,
    totalBookings,
    paymentExceptions,
    disputedDeposits,
    openTickets,
  };
};

const listUsersService = async (query) => {
  const options = getPaginationOptions(query);
  const filter = {};
  if (query.role) filter.role = query.role;
  if (query.isSuspended !== undefined) filter.isSuspended = query.isSuspended === 'true';
  if (query.q) {
    const regex = new RegExp(query.q, 'i');
    filter.$or = [{ name: regex }, { mobile: regex }, { email: regex }];
  }

  const [items, total] = await Promise.all([
    User.find(filter)
      .select('-passwordHash')
      .sort({ createdAt: -1 })
      .skip((options.page - 1) * options.limit)
      .limit(options.limit),
    User.countDocuments(filter),
  ]);

  return { items, meta: getPaginationMeta(total, options) };
};

const getUserByIdService = async (userId) => {
  const user = await User.findById(userId).select('-passwordHash');
  if (!user) throw new AppError('User not found', 404, ErrorCode.NOT_FOUND);
  return user;
};

const toggleUserSuspensionService = async (adminId, userId, suspend, note, req) => {
  const user = await User.findById(userId).select('-passwordHash');
  if (!user) throw new AppError('User not found', 404, ErrorCode.NOT_FOUND);

  user.isSuspended = suspend;
  await user.save();

  if (suspend) {
    await redis.del(`refresh:${user._id}`);
  }

  await recordAuditLog({
    actorId: adminId,
    action: suspend ? 'USER_SUSPENDED' : 'USER_RESTORED',
    targetType: 'User',
    targetId: user._id,
    metadata: { note },
    req,
  });

  return user;
};

const formatOwnerProfileDocs = (profile) => {
  const obj = profile.toObject ? profile.toObject() : profile;
  return {
    ...obj,
    idDocumentUrl: obj.idDocumentPublicId ? getSignedUrl(obj.idDocumentPublicId) : null,
    panDocumentUrl: obj.panDocumentPublicId ? getSignedUrl(obj.panDocumentPublicId) : null,
    ownerPhotoUrl: obj.ownerPhotoPublicId ? getSignedUrl(obj.ownerPhotoPublicId) : null,
  };
};

const getOwnerVerificationQueueService = async (query) => {
  const options = getPaginationOptions(query);
  const statusFilter = query.status || VerificationStatus.PENDING;
  const filter = statusFilter === 'all' ? {} : { verificationStatus: statusFilter };

  const [items, total] = await Promise.all([
    OwnerProfile.find(filter)
      .populate('userId', 'name mobile email createdAt')
      .sort({ updatedAt: 1 })
      .skip((options.page - 1) * options.limit)
      .limit(options.limit),
    OwnerProfile.countDocuments(filter),
  ]);

  return { items: items.map(formatOwnerProfileDocs), meta: getPaginationMeta(total, options) };
};

const reviewOwnerService = async (adminId, ownerProfileId, status, note, req) => {
  const profile = await OwnerProfile.findById(ownerProfileId);
  if (!profile) throw new AppError('Owner profile not found', 404, ErrorCode.NOT_FOUND);

  profile.verificationStatus = status;
  profile.adminReviewNote = note;
  profile.reviewedBy = adminId;
  profile.reviewedAt = new Date();
  await profile.save();

  const actionMap = {
    [VerificationStatus.APPROVED]: 'OWNER_APPROVED',
    [VerificationStatus.REJECTED]: 'OWNER_REJECTED',
    [VerificationStatus.MORE_INFO_REQUIRED]: 'OWNER_MORE_INFO_REQUESTED',
  };

  await Promise.all([
    recordAuditLog({
      actorId: adminId,
      action: actionMap[status] || 'OWNER_REVIEWED',
      targetType: 'OwnerProfile',
      targetId: profile._id,
      metadata: { status, note },
      req,
    }),
    Notification.create({
      userId: profile.userId,
      type: 'OWNER_VERIFICATION',
      title: `Owner Verification ${status.replace(/_/g, ' ')}`,
      body: note || `Your owner verification status is now: ${status}.`,
      relatedEntity: { type: 'OwnerProfile', id: profile._id },
    }),
  ]);

  return profile;
};

const getPropertyModerationQueueService = async (query) => {
  const options = getPaginationOptions(query);
  const statusFilter = query.status || VerificationStatus.PENDING;
  const filter =
    statusFilter === 'all'
      ? { isDeleted: false }
      : { isDeleted: false, verificationStatus: statusFilter };

  const [rawItems, total] = await Promise.all([
    Property.find(filter)
      .populate('ownerId', 'name mobile email createdAt isVerified isSuspended')
      .sort({ createdAt: 1 })
      .skip((options.page - 1) * options.limit)
      .limit(options.limit),
    Property.countDocuments(filter),
  ]);

  const ownerIds = Array.from(
    new Set(
      rawItems
        .map((p) => (p.ownerId && p.ownerId._id ? String(p.ownerId._id) : String(p.ownerId || '')))
        .filter(Boolean),
    ),
  );
  const ownerProfiles = ownerIds.length
    ? await OwnerProfile.find({ userId: { $in: ownerIds } })
    : [];
  const profileByUserId = new Map(
    ownerProfiles.map((prof) => [String(prof.userId), formatOwnerProfileDocs(prof)]),
  );

  const items = rawItems.map((prop) => {
    const formatted = formatProperty(prop, { includePrivateDocs: true });
    const ownerKey =
      formatted.ownerId && typeof formatted.ownerId === 'object'
        ? String(formatted.ownerId._id)
        : String(formatted.ownerId || '');
    return {
      ...formatted,
      ownerProfile: profileByUserId.get(ownerKey) || null,
    };
  });

  return { items, meta: getPaginationMeta(total, options) };
};

const moderatePropertyService = async (adminId, propertyId, action, note, req) => {
  const property = await Property.findOne({ _id: propertyId, isDeleted: false });
  if (!property) throw new AppError('Property not found', 404, ErrorCode.NOT_FOUND);

  let approvedOwnerProfile = null;
  if (action === 'approve') {
    approvedOwnerProfile = await OwnerProfile.findOne({ userId: property.ownerId });
    if (!approvedOwnerProfile || approvedOwnerProfile.verificationStatus !== VerificationStatus.APPROVED) {
      throw new AppError(
        'Approve the Owner KYC verification first before approving this property listing.',
        400,
        ErrorCode.OWNER_NOT_VERIFIED,
      );
    }
    if (!property.govtDocumentPublicId) {
      throw new AppError(
        'Government-Recognised Property Document must be uploaded by the owner before approving this property listing.',
        400,
        ErrorCode.VALIDATION_ERROR,
      );
    }
    property.verificationStatus = VerificationStatus.APPROVED;
    property.verifiedBadge = true;
    property.isPublished = true;
    property.adminNote = note;
  } else if (action === 'reject') {
    property.verificationStatus = VerificationStatus.REJECTED;
    property.verifiedBadge = false;
    property.isPublished = false;
    property.adminNote = note;
  } else if (action === 'suspend') {
    property.isPublished = false;
    property.verifiedBadge = false;
    property.adminNote = note;
  }

  await property.save();

  const auditActionMap = {
    approve: 'PROPERTY_APPROVED',
    reject: 'PROPERTY_REJECTED',
    suspend: 'PROPERTY_SUSPENDED',
  };

  await Promise.all([
    recordAuditLog({
      actorId: adminId,
      action: auditActionMap[action],
      targetType: 'Property',
      targetId: property._id,
      metadata: { note },
      req,
    }),
    Notification.create({
      userId: property.ownerId,
      type: 'PROPERTY_MODERATION',
      title: `Property ${action}d`,
      body: note || `Your property "${property.name}" was ${action}d by admin.`,
      relatedEntity: { type: 'Property', id: property._id },
    }),
  ]);

  if (action === 'approve') {
    try {
      const ownerUser = await User.findById(property.ownerId).select('name email mobile');
      if (ownerUser && ownerUser.email) {
        const mailResult = await sendPropertyApprovedEmail({
          ownerUser,
          ownerProfile: approvedOwnerProfile,
          property,
          formattedProperty: formatProperty(property),
          reviewNote: note,
        });
        if (mailResult && mailResult.sent) {
          property.listingEmailSentAt = new Date();
          await property.save();
          await recordAuditLog({
            actorId: adminId,
            action: 'PROPERTY_LISTED_EMAIL_SENT',
            targetType: 'Property',
            targetId: property._id,
            metadata: { to: ownerUser.email, from: mailResult.from },
            req,
          });
        }
      }
    } catch (emailErr) {
      logger.error(`Property approval email error for property ${property._id}: ${emailErr.message}`);
    }
  }

  return property;
};

const listVisitsAdminService = async (query) => {
  const options = getPaginationOptions(query);
  const filter = {};
  if (query.status) filter.status = query.status;

  const [items, total] = await Promise.all([
    VisitRequest.find(filter)
      .populate('studentId', 'name mobile')
      .populate('propertyId', 'name city locality')
      .populate('paymentId', 'status amount providerPaymentId')
      .sort({ createdAt: -1 })
      .skip((options.page - 1) * options.limit)
      .limit(options.limit),
    VisitRequest.countDocuments(filter),
  ]);

  return { items, meta: getPaginationMeta(total, options) };
};

const listBookingsAdminService = async (query) => {
  const options = getPaginationOptions(query);
  const filter = {};
  if (query.status) filter.status = query.status;

  const [items, total] = await Promise.all([
    Booking.find(filter)
      .populate('studentId', 'name mobile')
      .populate('ownerId', 'name mobile')
      .populate('propertyId', 'name city locality')
      .sort({ createdAt: -1 })
      .skip((options.page - 1) * options.limit)
      .limit(options.limit),
    Booking.countDocuments(filter),
  ]);

  return { items, meta: getPaginationMeta(total, options) };
};

const listPaymentsAdminService = async (query) => {
  const options = getPaginationOptions(query);
  const filter = {};
  if (query.status) filter.status = query.status;
  if (query.type) filter.type = query.type;

  const [items, total] = await Promise.all([
    Payment.find(filter)
      .populate('userId', 'name mobile role')
      .sort({ createdAt: -1 })
      .skip((options.page - 1) * options.limit)
      .limit(options.limit),
    Payment.countDocuments(filter),
  ]);

  return { items, meta: getPaginationMeta(total, options) };
};

const listDirectPaymentsAdminService = async (query) => {
  const options = getPaginationOptions(query);
  const filter = {};
  if (query.status) filter.status = query.status;
  if (query.purpose) filter.purpose = query.purpose;

  const [items, total] = await Promise.all([
    DirectPayment.find(filter)
      .populate('studentId', 'name mobile email')
      .populate('ownerId', 'name mobile email')
      .populate('propertyId', 'name city locality')
      .sort({ createdAt: -1 })
      .skip((options.page - 1) * options.limit)
      .limit(options.limit),
    DirectPayment.countDocuments(filter),
  ]);

  const formatted = items.map((doc) => {
    const obj = doc.toObject ? doc.toObject() : doc;
    return {
      ...obj,
      proofUrl: obj.proofPublicId ? getSignedUrl(obj.proofPublicId) : null,
    };
  });

  return { items: formatted, meta: getPaginationMeta(total, options) };
};

const listDepositsAdminService = async (query) => {
  const options = getPaginationOptions(query);
  const filter = {};
  if (query.status) filter.status = query.status;

  const [items, total] = await Promise.all([
    Deposit.find(filter)
      .populate('studentId', 'name mobile')
      .populate('ownerId', 'name mobile')
      .populate('bookingId', 'roomType checkInDate checkOutDate')
      .sort({ updatedAt: -1 })
      .skip((options.page - 1) * options.limit)
      .limit(options.limit),
    Deposit.countDocuments(filter),
  ]);

  return {
    items: items.map(formatDeposit),
    meta: getPaginationMeta(total, options),
  };
};

const resolveDepositDisputeService = async (adminId, depositId, settledAmount, decision, req) => {
  const deposit = await Deposit.findById(depositId);
  if (!deposit) throw new AppError('Deposit record not found', 404, ErrorCode.NOT_FOUND);

  if (settledAmount > deposit.amount) {
    throw new AppError(
      `Settled amount (₹${settledAmount}) cannot exceed deposit amount (₹${deposit.amount})`,
      422,
      ErrorCode.VALIDATION_ERROR,
    );
  }

  deposit.status = DepositStatus.SETTLED;
  deposit.settledAmount = settledAmount;
  deposit.adminDecision = decision;
  deposit.settledAt = new Date();
  await deposit.save();

  await Promise.all([
    recordAuditLog({
      actorId: adminId,
      action: 'DEPOSIT_DISPUTE_RESOLVED',
      targetType: 'Deposit',
      targetId: deposit._id,
      metadata: { settledAmount, decision },
      req,
    }),
    Notification.insertMany([
      {
        userId: deposit.studentId,
        type: 'DEPOSIT_RESOLVED',
        title: 'Deposit Dispute Resolved',
        body: `Admin resolved your deposit dispute. Refundable amount: ₹${settledAmount}.`,
        relatedEntity: { type: 'Deposit', id: deposit._id },
      },
      {
        userId: deposit.ownerId,
        type: 'DEPOSIT_RESOLVED',
        title: 'Deposit Dispute Resolved',
        body: `Admin resolved the deposit dispute. Student refund: ₹${settledAmount}.`,
        relatedEntity: { type: 'Deposit', id: deposit._id },
      },
    ]),
  ]);

  return formatDeposit(deposit);
};

const listSupportTicketsAdminService = async (query) => {
  const options = getPaginationOptions(query);
  const filter = {};
  if (query.status) filter.status = query.status;
  if (query.category) filter.category = query.category;

  const [items, total] = await Promise.all([
    SupportTicket.find(filter)
      .populate('raisedBy', 'name mobile role')
      .sort({ createdAt: -1 })
      .skip((options.page - 1) * options.limit)
      .limit(options.limit),
    SupportTicket.countDocuments(filter),
  ]);

  return { items: items.map(formatTicket), meta: getPaginationMeta(total, options) };
};

const listReviewsAdminService = async (query) => {
  const options = getPaginationOptions(query);
  const filter = {};
  if (query.isHidden !== undefined) filter.isHidden = query.isHidden === 'true';

  const [items, total] = await Promise.all([
    Review.find(filter)
      .populate('studentId', 'name mobile')
      .populate('propertyId', 'name city')
      .sort({ createdAt: -1 })
      .skip((options.page - 1) * options.limit)
      .limit(options.limit),
    Review.countDocuments(filter),
  ]);

  return { items, meta: getPaginationMeta(total, options) };
};

const listAuditLogsService = async (query) => {
  const options = getPaginationOptions(query);
  const filter = {};
  if (query.action) filter.action = query.action;
  if (query.actorId) filter.actorId = query.actorId;

  const [items, total] = await Promise.all([
    AuditLog.find(filter)
      .populate('actorId', 'name email role')
      .sort({ createdAt: -1 })
      .skip((options.page - 1) * options.limit)
      .limit(options.limit),
    AuditLog.countDocuments(filter),
  ]);

  return { items, meta: getPaginationMeta(total, options) };
};

const getPlatformSettingsService = async () => {
  let settings = await PlatformSetting.findOne({ key: 'global' });
  if (!settings) {
    settings = await PlatformSetting.create({ key: 'global' });
  }
  return settings;
};

const updatePlatformSettingsService = async (adminId, updates, req) => {
  const settings = await PlatformSetting.findOneAndUpdate(
    { key: 'global' },
    { $set: updates },
    { new: true, upsert: true },
  );

  await recordAuditLog({
    actorId: adminId,
    action: 'PLATFORM_SETTINGS_UPDATED',
    targetType: 'PlatformSetting',
    targetId: settings._id,
    metadata: updates,
    req,
  });

  return settings;
};

module.exports = {
  getDashboardStatsService,
  listUsersService,
  getUserByIdService,
  toggleUserSuspensionService,
  getOwnerVerificationQueueService,
  reviewOwnerService,
  getPropertyModerationQueueService,
  moderatePropertyService,
  listVisitsAdminService,
  listBookingsAdminService,
  listPaymentsAdminService,
  listDirectPaymentsAdminService,
  listDepositsAdminService,
  resolveDepositDisputeService,
  listSupportTicketsAdminService,
  listReviewsAdminService,
  listAuditLogsService,
  getPlatformSettingsService,
  updatePlatformSettingsService,
};
