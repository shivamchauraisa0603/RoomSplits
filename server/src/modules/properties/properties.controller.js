const {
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
} = require('./properties.service');
const { sendSuccess } = require('../../utils/apiResponse.util');

const createProperty = async (req, res, next) => {
  try {
    const property = await createPropertyService(req.user._id, req.body, req.file, req);
    sendSuccess(res, property, 201);
  } catch (err) {
    next(err);
  }
};

const updateProperty = async (req, res, next) => {
  try {
    const property = await updatePropertyService(req.user._id, req.params.id, req.body);
    sendSuccess(res, property);
  } catch (err) {
    next(err);
  }
};

const deleteProperty = async (req, res, next) => {
  try {
    await deletePropertyService(req.user._id, req.params.id);
    sendSuccess(res, { message: 'Property deleted' });
  } catch (err) {
    next(err);
  }
};

const uploadPropertyPhotos = async (req, res, next) => {
  try {
    const property = await uploadPropertyPhotosService(req.user._id, req.params.id, req.files);
    sendSuccess(res, property);
  } catch (err) {
    next(err);
  }
};

const deletePropertyPhoto = async (req, res, next) => {
  try {
    const publicId = decodeURIComponent(req.params.photoKey);
    const property = await deletePropertyPhotoService(req.user._id, req.params.id, publicId);
    sendSuccess(res, property);
  } catch (err) {
    next(err);
  }
};

const uploadGovtPropertyDoc = async (req, res, next) => {
  try {
    const property = await uploadGovtPropertyDocService(req.user._id, req.params.id, req.file, req);
    sendSuccess(res, property);
  } catch (err) {
    next(err);
  }
};

const publishProperty = async (req, res, next) => {
  try {
    const property = await publishPropertyService(req.user._id, req.params.id);
    sendSuccess(res, property);
  } catch (err) {
    next(err);
  }
};

const getOwnerListings = async (req, res, next) => {
  try {
    const { items, meta } = await getOwnerListingsService(req.user._id, req.query);
    sendSuccess(res, items, 200, meta);
  } catch (err) {
    next(err);
  }
};

const searchProperties = async (req, res, next) => {
  try {
    const { items, meta } = await searchPropertiesService(req.query);
    sendSuccess(res, items, 200, meta);
  } catch (err) {
    next(err);
  }
};

const getPropertyById = async (req, res, next) => {
  try {
    const property = await getPropertyByIdService(req.params.id, req.user);
    sendSuccess(res, property);
  } catch (err) {
    next(err);
  }
};

const compareProperties = async (req, res, next) => {
  try {
    const comparison = await comparePropertiesService(req.query.ids);
    sendSuccess(res, comparison);
  } catch (err) {
    next(err);
  }
};

module.exports = {
  createProperty,
  updateProperty,
  deleteProperty,
  uploadPropertyPhotos,
  deletePropertyPhoto,
  uploadGovtPropertyDoc,
  publishProperty,
  getOwnerListings,
  searchProperties,
  getPropertyById,
  compareProperties,
};
