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

const formatOwnerProfile = (profile) => {
  const obj = profile.toObject();
  return {
    ...obj,
    idDocumentUrl: obj.idDocumentPublicId ? getSignedUrl(obj.idDocumentPublicId) : null,
    authorityDocumentUrl: obj.authorityDocumentPublicId
      ? getSignedUrl(obj.authorityDocumentPublicId)
      : null,
  };
};

const applyOwnerService = async (userId, businessName, files) => {
  let profile = await OwnerProfile.findOne({ userId });
  if (!profile) {
    profile = new OwnerProfile({ userId });
  }

  if (profile.verificationStatus === VerificationStatus.APPROVED) {
    throw new AppError('Owner is already verified', 400, ErrorCode.ALREADY_EXISTS);
  }

  if (businessName) {
    profile.businessName = businessName;
  }

  if (files && files.idDocument && files.idDocument[0]) {
    const uploaded = await uploadToCloudinary(
      files.idDocument[0].buffer,
      `accommodation/private/owners/${userId}/identity`,
      true,
    );
    profile.idDocumentPublicId = uploaded.publicId;
  }

  if (files && files.authorityDocument && files.authorityDocument[0]) {
    const uploaded = await uploadToCloudinary(
      files.authorityDocument[0].buffer,
      `accommodation/private/owners/${userId}/authority`,
      true,
    );
    profile.authorityDocumentPublicId = uploaded.publicId;
  }

  if (!profile.idDocumentPublicId || !profile.authorityDocumentPublicId) {
    throw new AppError(
      'Both identity and property authority documents are required',
      422,
      ErrorCode.VALIDATION_ERROR,
    );
  }

  profile.verificationStatus = VerificationStatus.PENDING;
  profile.adminReviewNote = undefined;
  await profile.save();

  return formatOwnerProfile(profile);
};

const getOwnerProfileService = async (userId) => {
  const profile = await OwnerProfile.findOne({ userId }).populate('userId', 'name mobile email');
  if (!profile) throw new AppError('Owner profile not found', 404, ErrorCode.NOT_FOUND);
  return formatOwnerProfile(profile);
};

const updateOwnerProfileService = async (userId, businessName, files) => {
  const profile = await OwnerProfile.findOne({ userId });
  if (!profile) throw new AppError('Owner profile not found', 404, ErrorCode.NOT_FOUND);

  if (businessName) profile.businessName = businessName;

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

  if (files && files.authorityDocument && files.authorityDocument[0]) {
    const uploaded = await uploadToCloudinary(
      files.authorityDocument[0].buffer,
      `accommodation/private/owners/${userId}/authority`,
      true,
    );
    profile.authorityDocumentPublicId = uploaded.publicId;
    docsUpdated = true;
  }

  if (
    docsUpdated &&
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
