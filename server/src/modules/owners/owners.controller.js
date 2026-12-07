const {
  applyOwnerService,
  getOwnerProfileService,
  updateOwnerProfileService,
  getOwnerDashboardService,
} = require('./owners.service');
const { sendSuccess } = require('../../utils/apiResponse.util');

const applyOwner = async (req, res, next) => {
  try {
    const profile = await applyOwnerService(req.user._id, req.body, req.files, req);
    sendSuccess(res, profile, 200);
  } catch (err) {
    next(err);
  }
};

const getOwnerProfile = async (req, res, next) => {
  try {
    const profile = await getOwnerProfileService(req.user._id);
    sendSuccess(res, profile);
  } catch (err) {
    next(err);
  }
};

const updateOwnerProfile = async (req, res, next) => {
  try {
    const profile = await updateOwnerProfileService(req.user._id, req.body, req.files, req);
    sendSuccess(res, profile);
  } catch (err) {
    next(err);
  }
};

const getOwnerDashboard = async (req, res, next) => {
  try {
    const stats = await getOwnerDashboardService(req.user._id);
    sendSuccess(res, stats);
  } catch (err) {
    next(err);
  }
};

module.exports = { applyOwner, getOwnerProfile, updateOwnerProfile, getOwnerDashboard };
