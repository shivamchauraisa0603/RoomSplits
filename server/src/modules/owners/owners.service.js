const { OwnerProfile } = require('../../models/OwnerProfile.model');
const { Property } = require('../../models/Property.model');
const { VisitRequest } = require('../../models/VisitRequest.model');
const { Booking } = require('../../models/Booking.model');
const { Payment } = require('../../models/Payment.model');
const {
  VerificationStatus,
  VisitStatus,
  BookingStatus,
  PaymentType,
  PaymentStatus,
} = require('../../constants/status');
const { AppError } = require('../../utils/appError.util');
const { ErrorCode } = require('../../constants/errorCodes');
const { uploadToCloudinary, getSignedUrl } = require('../../utils/cloudinary.util');
const { recordAuditLog } = require('../../utils/audit.util');

const formatOwnerProfile = (profile) => {
  const obj = profile.toObject();
  return {
    ...obj,
    idDocumentUrl: obj.idDocumentPublicId ? getSignedUrl(obj.idDocumentPublicId) : null,
    panDocumentUrl: obj.panDocumentPublicId ? getSignedUrl(obj.panDocumentPublicId) : null,
    ownerPhotoUrl: obj.ownerPhotoPublicId ? getSignedUrl(obj.ownerPhotoPublicId) : null,
    authorityDocumentUrl: obj.authorityDocumentPublicId
      ? getSignedUrl(obj.authorityDocumentPublicId)
      : null,
  };
};

const applyPayoutAndDocFields = async (userId, profile, data = {}, files) => {
  if (data.businessName) profile.businessName = data.businessName;

  let payoutChanged = false;
  for (const field of ['upiId', 'bankAccountHolder', 'bankAccountNumber', 'ifscCode']) {
    if (data[field] !== undefined && data[field] !== profile[field]) {
      profile[field] = field === 'ifscCode' ? String(data[field]).toUpperCase() : data[field];
      payoutChanged = true;
    }
  }

  let docsUpdated = false;
  if (files && files.idDocument && files.idDocument[0]) {
    const uploaded = await uploadToCloudinary(
      files.idDocument[0].buffer,
      `accommodation/private/owners/${userId}/identity`,
      true,
    );
    profile.idDocumentPublicId = uploaded.publicId;
    docsUpdated = true;
  }

  if (files && files.panDocument && files.panDocument[0]) {
    const uploaded = await uploadToCloudinary(
      files.panDocument[0].buffer,
      `accommodation/private/owners/${userId}/pan`,
      true,
    );
    profile.panDocumentPublicId = uploaded.publicId;
    docsUpdated = true;
  }

  if (files && files.ownerPhoto && files.ownerPhoto[0]) {
    const uploaded = await uploadToCloudinary(
      files.ownerPhoto[0].buffer,
      `accommodation/private/owners/${userId}/photo`,
      true,
    );
    profile.ownerPhotoPublicId = uploaded.publicId;
    docsUpdated = true;
  }

  if (files && files.authorityDocument && files.authorityDocument[0]) {
    const uploaded = await uploadToCloudinary(
      files.authorityDocument[0].buffer,
      `accommodation/private/owners/${userId}/authority`,
      true,
    );
    profile.authorityDocumentPublicId = uploaded.publicId;
    docsUpdated = true;
  }

  return { payoutChanged, docsUpdated };
};

const applyOwnerService = async (userId, data, files, req) => {
  let profile = await OwnerProfile.findOne({ userId });
  if (!profile) {
    profile = new OwnerProfile({ userId });
  }

  if (profile.verificationStatus === VerificationStatus.APPROVED) {
    throw new AppError('Owner is already verified', 400, ErrorCode.ALREADY_EXISTS);
  }

  await applyPayoutAndDocFields(userId, profile, data, files);

  if (
    !profile.idDocumentPublicId ||
    !profile.panDocumentPublicId ||
    !profile.ownerPhotoPublicId ||
    !profile.authorityDocumentPublicId
  ) {
    throw new AppError(
      'Aadhaar Card, PAN Card, Owner Photo, and Property Authority Deed are all required',
      422,
      ErrorCode.VALIDATION_ERROR,
    );
  }

  if (!profile.upiId && !(profile.bankAccountNumber && profile.ifscCode)) {
    throw new AppError(
      'Provide a valid UPI ID or bank account + IFSC so students can pay rent directly after check-in',
      422,
      ErrorCode.VALIDATION_ERROR,
    );
  }

  profile.verificationStatus = VerificationStatus.PENDING;
  profile.adminReviewNote = undefined;
  await profile.save();

  await recordAuditLog({
    actorId: userId,
    action: 'OWNER_KYC_SUBMITTED',
    targetType: 'OwnerProfile',
    targetId: profile._id,
    metadata: { hasUpi: Boolean(profile.upiId), hasBank: Boolean(profile.bankAccountNumber) },
    req,
  });

  return formatOwnerProfile(profile);
};

const getOwnerProfileService = async (userId) => {
  const profile = await OwnerProfile.findOne({ userId }).populate('userId', 'name mobile email');
  if (!profile) throw new AppError('Owner profile not found', 404, ErrorCode.NOT_FOUND);
  return formatOwnerProfile(profile);
};

const updateOwnerProfileService = async (userId, data, files, req) => {
  const profile = await OwnerProfile.findOne({ userId });
  if (!profile) throw new AppError('Owner profile not found', 404, ErrorCode.NOT_FOUND);

  const wasApproved = profile.verificationStatus === VerificationStatus.APPROVED;
  const { payoutChanged, docsUpdated } = await applyPayoutAndDocFields(userId, profile, data, files);

  // Prevent compromised accounts from swapping bank/UPI details without admin re-verification
  if (wasApproved && payoutChanged) {
    profile.verificationStatus = VerificationStatus.PENDING;
    profile.adminReviewNote = 'Payout bank/UPI details updated — awaiting Admin re-verification.';
    await recordAuditLog({
      actorId: userId,
      action: 'OWNER_PAYOUT_MODIFIED_REVERIFY_REQUIRED',
      targetType: 'OwnerProfile',
      targetId: profile._id,
      metadata: { upiId: profile.upiId, ifscCode: profile.ifscCode },
      req,
    });
  } else if (
    (docsUpdated || payoutChanged) &&
    (profile.verificationStatus === VerificationStatus.REJECTED ||
      profile.verificationStatus === VerificationStatus.MORE_INFO_REQUIRED)
  ) {
    profile.verificationStatus = VerificationStatus.PENDING;
    profile.adminReviewNote = undefined;
  }

  await profile.save();
  return formatOwnerProfile(profile);
};

const getOwnerDashboardService = async (userId) => {
  const ownerProperties = await Property.find({ ownerId: userId, isDeleted: false }).select(
    '_id isPublished verificationStatus rooms',
  );
  const propertyIds = ownerProperties.map((p) => p._id);

  const paidVisitPaymentIds = await Payment.find({
    type: PaymentType.VISIT_FEE,
    status: PaymentStatus.CAPTURED,
  }).distinct('_id');

  const [pendingVisits, pendingBookings, activeBookings] = await Promise.all([
    VisitRequest.countDocuments({
      propertyId: { $in: propertyIds },
      status: VisitStatus.PENDING,
      paymentId: { $in: paidVisitPaymentIds },
    }),
    Booking.countDocuments({
      ownerId: userId,
      status: BookingStatus.PENDING,
    }),
    Booking.countDocuments({
      ownerId: userId,
      status: { $in: [BookingStatus.ACCEPTED, BookingStatus.CHECKED_IN] },
    }),
  ]);

  const totalRoomsAvailable = ownerProperties.reduce(
    (sum, prop) => sum + prop.rooms.reduce((rSum, r) => rSum + (r.available || 0), 0),
    0,
  );

  return {
    totalProperties: ownerProperties.length,
    publishedProperties: ownerProperties.filter(
      (p) => p.isPublished && p.verificationStatus === VerificationStatus.APPROVED,
    ).length,
    totalRoomsAvailable,
    pendingVisits,
    pendingBookings,
    activeResidents: activeBookings,
  };
};

module.exports = {
  applyOwnerService,
  getOwnerProfileService,
  updateOwnerProfileService,
  getOwnerDashboardService,
};
