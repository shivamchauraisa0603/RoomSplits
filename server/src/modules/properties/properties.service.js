const cloudinary = require('../../config/cloudinary');
const { Property } = require('../../models/Property.model');
const { OwnerProfile } = require('../../models/OwnerProfile.model');
const { VerificationStatus } = require('../../constants/status');
const { Role } = require('../../constants/roles');
const { AppError } = require('../../utils/appError.util');
const { ErrorCode } = require('../../constants/errorCodes');
const { uploadToCloudinary, deleteFromCloudinary, getSignedUrl } = require('../../utils/cloudinary.util');
const { getPaginationOptions, getPaginationMeta } = require('../../utils/pagination.util');
const { recordAuditLog } = require('../../utils/audit.util');
const { OWNER_TERMS_VERSION } = require('../../constants/ownerTerms');

const formatProperty = (doc, { includePrivateDocs = false } = {}) => {
  const obj = doc.toObject ? doc.toObject() : { ...doc };
  const govtDocId = obj.govtDocumentPublicId;
  delete obj.govtDocumentPublicId;

  return {
    ...obj,
    ...(includePrivateDocs
      ? { govtDocumentUrl: govtDocId ? getSignedUrl(govtDocId) : null }
      : {}),
    photoUrls: (obj.photos || []).map((publicId) => ({
      publicId,
      url:
        publicId.startsWith('http://') ||
        publicId.startsWith('https://') ||
        publicId.startsWith('local:')
          ? getSignedUrl(publicId)
          : cloudinary.url(publicId, { secure: true, quality: 'auto', fetch_format: 'auto' }),
    })),
  };
};

const ensureOwnerKycSubmitted = async (ownerId) => {
  const profile = await OwnerProfile.findOne({ userId: ownerId });
  const isApproved = profile && profile.verificationStatus === VerificationStatus.APPROVED;
  const hasCompleteDocs =
    profile &&
    profile.idDocumentPublicId &&
    (isApproved || (profile.panDocumentPublicId && profile.ownerPhotoPublicId));

  if (
    !profile ||
    !hasCompleteDocs ||
    (!profile.upiId && !(profile.bankAccountNumber && profile.ifscCode))
  ) {
    throw new AppError(
      'Please upload your Aadhaar, PAN Card, Owner Photo, and UPI/bank details before creating a listing',
      403,
      ErrorCode.OWNER_NOT_VERIFIED,
    );
  }
  if (profile.verificationStatus === VerificationStatus.REJECTED) {
    throw new AppError(
      'Your KYC verification was rejected. Please update your KYC details first.',
      403,
      ErrorCode.OWNER_NOT_VERIFIED,
    );
  }
};

const ensureVerifiedOwner = async (ownerId) => {
  const profile = await OwnerProfile.findOne({ userId: ownerId });
  if (!profile || profile.verificationStatus !== VerificationStatus.APPROVED) {
    throw new AppError(
      'Owner account must be verified before publishing properties',
      403,
      ErrorCode.OWNER_NOT_VERIFIED,
    );
  }
};

const createPropertyService = async (ownerId, data, govtDocFile, req) => {
  await ensureOwnerKycSubmitted(ownerId);

  if (!govtDocFile || !govtDocFile.buffer) {
    throw new AppError(
      'Government-Recognised Property Document is mandatory when listing a property',
      422,
      ErrorCode.VALIDATION_ERROR,
    );
  }

  const uploadedGovtDoc = await uploadToCloudinary(
    govtDocFile.buffer,
    `accommodation/private/owners/${ownerId}/properties`,
    true,
  );

  const termsAcceptedAt = new Date();
  const termsVersion = data.termsVersion || OWNER_TERMS_VERSION;

  const property = await Property.create({
    ownerId,
    type: data.type,
    name: data.name,
    description: data.description,
    address: data.address,
    city: data.city,
    locality: data.locality,
    pincode: data.pincode,
    location: { type: 'Point', coordinates: data.coordinates },
    gender: data.gender,
    rooms: data.rooms,
    additionalCharges: data.additionalCharges || [],
    rules: data.rules || [],
    govtDocumentPublicId: uploadedGovtDoc.publicId,
    govtDocumentUploadedAt: new Date(),
    termsAccepted: true,
    termsAcceptedAt,
    termsVersion,
    termsAcceptedIp: req?.ip,
    isPublished: false,
    verificationStatus: VerificationStatus.PENDING,
  });

  await recordAuditLog({
    actorId: ownerId,
    action: 'OWNER_PROPERTY_TERMS_ACCEPTED',
    targetType: 'Property',
    targetId: property._id,
    metadata: { termsVersion, termsAcceptedAt, govtDocumentUploaded: true },
    req,
  });

  return formatProperty(property, { includePrivateDocs: true });
};

const updatePropertyService = async (ownerId, propertyId, data) => {
  const property = await Property.findOne({ _id: propertyId, isDeleted: false });
  if (!property) throw new AppError('Property not found', 404, ErrorCode.NOT_FOUND);
  if (String(property.ownerId) !== String(ownerId)) {
    throw new AppError('Not authorized to modify this property', 403, ErrorCode.RESOURCE_NOT_OWNER);
  }

  const updates = { ...data };
  if (data.coordinates) {
    updates.location = { type: 'Point', coordinates: data.coordinates };
    delete updates.coordinates;
  }

  Object.assign(property, updates);
  await property.save();

  return formatProperty(property, { includePrivateDocs: true });
};

const deletePropertyService = async (ownerId, propertyId) => {
  const property = await Property.findOne({ _id: propertyId, isDeleted: false });
  if (!property) throw new AppError('Property not found', 404, ErrorCode.NOT_FOUND);
  if (String(property.ownerId) !== String(ownerId)) {
    throw new AppError('Not authorized to delete this property', 403, ErrorCode.RESOURCE_NOT_OWNER);
  }

  property.isDeleted = true;
  property.isPublished = false;
  await property.save();
};

const uploadPropertyPhotosService = async (ownerId, propertyId, files) => {
  const property = await Property.findOne({ _id: propertyId, isDeleted: false });
  if (!property) throw new AppError('Property not found', 404, ErrorCode.NOT_FOUND);
  if (String(property.ownerId) !== String(ownerId)) {
    throw new AppError('Not authorized to upload photos', 403, ErrorCode.RESOURCE_NOT_OWNER);
  }

  if (!files || files.length === 0) {
    throw new AppError('At least one photo is required', 422, ErrorCode.VALIDATION_ERROR);
  }

  const uploaded = await Promise.all(
    files.map((file) =>
      uploadToCloudinary(file.buffer, `accommodation/properties/${propertyId}/photos`, false),
    ),
  );

  const newPublicIds = uploaded.map((u) => u.publicId);
  property.photos.push(...newPublicIds);
  await property.save();

  return formatProperty(property, { includePrivateDocs: true });
};

const deletePropertyPhotoService = async (ownerId, propertyId, publicId) => {
  const property = await Property.findOne({ _id: propertyId, isDeleted: false });
  if (!property) throw new AppError('Property not found', 404, ErrorCode.NOT_FOUND);
  if (String(property.ownerId) !== String(ownerId)) {
    throw new AppError('Not authorized to delete photos', 403, ErrorCode.RESOURCE_NOT_OWNER);
  }

  if (!property.photos.includes(publicId)) {
    throw new AppError('Photo not found on this property', 404, ErrorCode.NOT_FOUND);
  }

  await deleteFromCloudinary(publicId);
  property.photos = property.photos.filter((p) => p !== publicId);
  await property.save();

  return formatProperty(property, { includePrivateDocs: true });
};

const uploadGovtPropertyDocService = async (ownerId, propertyId, file, req) => {
  const property = await Property.findOne({ _id: propertyId, isDeleted: false });
  if (!property) throw new AppError('Property not found', 404, ErrorCode.NOT_FOUND);
  if (String(property.ownerId) !== String(ownerId)) {
    throw new AppError('Not authorized to upload property documents', 403, ErrorCode.RESOURCE_NOT_OWNER);
  }
  if (!file || !file.buffer) {
    throw new AppError('Government-Recognised Property Document file is required', 422, ErrorCode.VALIDATION_ERROR);
  }

  const uploaded = await uploadToCloudinary(
    file.buffer,
    `accommodation/private/owners/${ownerId}/properties`,
    true,
  );
  if (property.govtDocumentPublicId) {
    await deleteFromCloudinary(property.govtDocumentPublicId).catch(() => {});
  }

  property.govtDocumentPublicId = uploaded.publicId;
  property.govtDocumentUploadedAt = new Date();
  if (property.verificationStatus !== VerificationStatus.PENDING) {
    property.verificationStatus = VerificationStatus.PENDING;
    property.isPublished = false;
    property.verifiedBadge = false;
    property.adminNote = 'Government property document updated — pending admin verification';
  }
  await property.save();

  await recordAuditLog({
    actorId: ownerId,
    action: 'OWNER_PROPERTY_GOVT_DOC_UPLOADED',
    targetType: 'Property',
    targetId: property._id,
    metadata: { govtDocumentUploadedAt: property.govtDocumentUploadedAt },
    req,
  });

  return formatProperty(property, { includePrivateDocs: true });
};

const publishPropertyService = async (ownerId, propertyId) => {
  await ensureVerifiedOwner(ownerId);

  const property = await Property.findOne({ _id: propertyId, isDeleted: false });
  if (!property) throw new AppError('Property not found', 404, ErrorCode.NOT_FOUND);
  if (String(property.ownerId) !== String(ownerId)) {
    throw new AppError('Not authorized to publish this property', 403, ErrorCode.RESOURCE_NOT_OWNER);
  }
  if (!property.govtDocumentPublicId) {
    throw new AppError(
      'Upload your Government-Recognised Property Document before publishing this property.',
      400,
      ErrorCode.VALIDATION_ERROR,
    );
  }

  property.isPublished = true;
  if (property.verificationStatus === VerificationStatus.REJECTED) {
    property.verificationStatus = VerificationStatus.PENDING;
    property.adminNote = undefined;
  }
  await property.save();

  return formatProperty(property, { includePrivateDocs: true });
};

const getOwnerListingsService = async (ownerId, query) => {
  const options = getPaginationOptions(query);
  const filter = { ownerId, isDeleted: false };

  const [items, total] = await Promise.all([
    Property.find(filter)
      .sort({ createdAt: -1 })
      .skip((options.page - 1) * options.limit)
      .limit(options.limit),
    Property.countDocuments(filter),
  ]);

  return {
    items: items.map((item) => formatProperty(item, { includePrivateDocs: true })),
    meta: getPaginationMeta(total, options),
  };
};

const searchPropertiesService = async (query) => {
  const options = getPaginationOptions(query);
  const filter = {
    isDeleted: false,
    isPublished: true,
    verificationStatus: VerificationStatus.APPROVED,
  };

  if (query.city) filter.city = new RegExp(query.city, 'i');
  if (query.locality) filter.locality = new RegExp(query.locality, 'i');
  if (query.type) filter.type = query.type;
  if (query.gender) filter.gender = query.gender;
  if (query.verifiedOnly === 'true') filter.verifiedBadge = true;

  if (query.q) {
    const regex = new RegExp(query.q, 'i');
    filter.$or = [{ name: regex }, { city: regex }, { locality: regex }, { address: regex }];
  }

  if (query.minRent !== undefined || query.maxRent !== undefined) {
    const rentFilter = {};
    if (query.minRent !== undefined) rentFilter.$gte = Number(query.minRent);
    if (query.maxRent !== undefined) rentFilter.$lte = Number(query.maxRent);
    filter['rooms.rent'] = rentFilter;
  }

  if (query.amenities) {
    const amenityList = query.amenities
      .split(',')
      .map((a) => a.trim())
      .filter(Boolean);
    if (amenityList.length > 0) {
      filter['rooms.amenities'] = { $all: amenityList };
    }
  }

  if (query.lat !== undefined && query.lng !== undefined) {
    const radiusKm = Number(query.radiusKm || 10);
    filter.location = {
      $geoWithin: {
        $centerSphere: [[Number(query.lng), Number(query.lat)], radiusKm / 6378.1],
      },
    };
  }

  let sortOption = { createdAt: -1 };
  if (query.sort === 'rent_asc') sortOption = { 'rooms.rent': 1 };
  else if (query.sort === 'rent_desc') sortOption = { 'rooms.rent': -1 };
  else if (query.sort === 'rating') sortOption = { rating: -1, reviewCount: -1 };

  const [items, total] = await Promise.all([
    Property.find(filter)
      .sort(sortOption)
      .skip((options.page - 1) * options.limit)
      .limit(options.limit),
    Property.countDocuments(filter),
  ]);

  return {
    items: items.map((item) => formatProperty(item, { includePrivateDocs: true })),
    meta: getPaginationMeta(total, options),
  };
};

const getPropertyByIdService = async (propertyId, requester) => {
  const property = await Property.findOne({ _id: propertyId, isDeleted: false }).populate(
    'ownerId',
    'name mobile',
  );
  if (!property) throw new AppError('Property not found', 404, ErrorCode.NOT_FOUND);

  const ownerIdStr = String(property.ownerId._id || property.ownerId);
  const isOwner = Boolean(requester && String(requester._id) === ownerIdStr);
  const isAdmin = Boolean(requester && requester.role === Role.ADMIN);

  const isPubliclyVisible =
    property.isPublished && property.verificationStatus === VerificationStatus.APPROVED;

  if (!isPubliclyVisible && !isOwner && !isAdmin) {
    throw new AppError('Property not found', 404, ErrorCode.NOT_FOUND);
  }

  return formatProperty(property, { includePrivateDocs: isOwner || isAdmin });
};

const comparePropertiesService = async (idsParam) => {
  const ids = idsParam
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);

  if (ids.length < 2 || ids.length > 4) {
    throw new AppError('Please select between 2 and 4 properties to compare', 422, ErrorCode.VALIDATION_ERROR);
  }

  const properties = await Property.find({
    _id: { $in: ids },
    isDeleted: false,
    isPublished: true,
    verificationStatus: VerificationStatus.APPROVED,
  });

  return properties.map((p) => {
    const formatted = formatProperty(p);
    const rents = p.rooms.map((r) => r.rent);
    const deposits = p.rooms.map((r) => r.deposit);
    const extraChargesTotal = (p.additionalCharges || []).reduce((sum, c) => sum + c.amount, 0);
    const minRent = rents.length ? Math.min(...rents) : 0;

    return {
      ...formatted,
      comparisonSummary: {
        minRent,
        maxRent: rents.length ? Math.max(...rents) : 0,
        minDeposit: deposits.length ? Math.min(...deposits) : 0,
        extraChargesTotal,
        estimatedMonthlyCost: minRent + extraChargesTotal,
        amenities: [...new Set(p.rooms.flatMap((r) => r.amenities || []))],
      },
    };
  });
};

module.exports = {
  formatProperty,
  createPropertyService,
  updatePropertyService,
  deletePropertyService,
  uploadPropertyPhotosService,
  deletePropertyPhotoService,
  uploadGovtPropertyDocService,
  publishPropertyService,
  getOwnerListingsService,
  searchPropertiesService,
  getPropertyByIdService,
  comparePropertiesService,
};
