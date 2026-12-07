const {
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
} = require('./admin.service');
const { VerificationStatus } = require('../../constants/status');
const { sendSuccess } = require('../../utils/apiResponse.util');

const getDashboardStats = async (_req, res, next) => {
  try {
    const stats = await getDashboardStatsService();
    sendSuccess(res, stats);
  } catch (err) {
    next(err);
  }
};

const listUsers = async (req, res, next) => {
  try {
    const { items, meta } = await listUsersService(req.query);
    sendSuccess(res, items, 200, meta);
  } catch (err) {
    next(err);
  }
};

const getUserById = async (req, res, next) => {
  try {
    const user = await getUserByIdService(req.params.id);
    sendSuccess(res, user);
  } catch (err) {
    next(err);
  }
};

const suspendUser = async (req, res, next) => {
  try {
    const user = await toggleUserSuspensionService(
      req.user._id,
      req.params.id,
      true,
      req.body.note,
      req,
    );
    sendSuccess(res, user);
  } catch (err) {
    next(err);
  }
};

const restoreUser = async (req, res, next) => {
  try {
    const user = await toggleUserSuspensionService(
      req.user._id,
      req.params.id,
      false,
      req.body.note,
      req,
    );
    sendSuccess(res, user);
  } catch (err) {
    next(err);
  }
};

const getOwnerVerificationQueue = async (req, res, next) => {
  try {
    const { items, meta } = await getOwnerVerificationQueueService(req.query);
    sendSuccess(res, items, 200, meta);
  } catch (err) {
    next(err);
  }
};

const approveOwner = async (req, res, next) => {
  try {
    const profile = await reviewOwnerService(
      req.user._id,
      req.params.id,
      VerificationStatus.APPROVED,
      req.body.note,
      req,
    );
    sendSuccess(res, profile);
  } catch (err) {
    next(err);
  }
};

const rejectOwner = async (req, res, next) => {
  try {
    const profile = await reviewOwnerService(
      req.user._id,
      req.params.id,
      VerificationStatus.REJECTED,
      req.body.note,
      req,
    );
    sendSuccess(res, profile);
  } catch (err) {
    next(err);
  }
};

const requestOwnerInfo = async (req, res, next) => {
  try {
    const profile = await reviewOwnerService(
      req.user._id,
      req.params.id,
      VerificationStatus.MORE_INFO_REQUIRED,
      req.body.note,
      req,
    );
    sendSuccess(res, profile);
  } catch (err) {
    next(err);
  }
};

const getPropertyModerationQueue = async (req, res, next) => {
  try {
    const { items, meta } = await getPropertyModerationQueueService(req.query);
    sendSuccess(res, items, 200, meta);
  } catch (err) {
    next(err);
  }
};

const approveProperty = async (req, res, next) => {
  try {
    const property = await moderatePropertyService(
      req.user._id,
      req.params.id,
      'approve',
      req.body.note,
      req,
    );
    sendSuccess(res, property);
  } catch (err) {
    next(err);
  }
};

const rejectProperty = async (req, res, next) => {
  try {
    const property = await moderatePropertyService(
      req.user._id,
      req.params.id,
      'reject',
      req.body.note,
      req,
    );
    sendSuccess(res, property);
  } catch (err) {
    next(err);
  }
};

const suspendProperty = async (req, res, next) => {
  try {
    const property = await moderatePropertyService(
      req.user._id,
      req.params.id,
      'suspend',
      req.body.note,
      req,
    );
    sendSuccess(res, property);
  } catch (err) {
    next(err);
  }
};

const listVisitsAdmin = async (req, res, next) => {
  try {
    const { items, meta } = await listVisitsAdminService(req.query);
    sendSuccess(res, items, 200, meta);
  } catch (err) {
    next(err);
  }
};

const listBookingsAdmin = async (req, res, next) => {
  try {
    const { items, meta } = await listBookingsAdminService(req.query);
    sendSuccess(res, items, 200, meta);
  } catch (err) {
    next(err);
  }
};

const listPaymentsAdmin = async (req, res, next) => {
  try {
    const { items, meta } = await listPaymentsAdminService(req.query);
    sendSuccess(res, items, 200, meta);
  } catch (err) {
    next(err);
  }
};

const listDirectPaymentsAdmin = async (req, res, next) => {
  try {
    const { items, meta } = await listDirectPaymentsAdminService(req.query);
    sendSuccess(res, items, 200, meta);
  } catch (err) {
    next(err);
  }
};

const listDepositsAdmin = async (req, res, next) => {
  try {
    const { items, meta } = await listDepositsAdminService(req.query);
    sendSuccess(res, items, 200, meta);
  } catch (err) {
    next(err);
  }
};

const resolveDepositDispute = async (req, res, next) => {
  try {
    const deposit = await resolveDepositDisputeService(
      req.user._id,
      req.params.id,
      req.body.settledAmount,
      req.body.decision,
      req,
    );
    sendSuccess(res, deposit);
  } catch (err) {
    next(err);
  }
};

const listSupportTicketsAdmin = async (req, res, next) => {
  try {
    const { items, meta } = await listSupportTicketsAdminService(req.query);
    sendSuccess(res, items, 200, meta);
  } catch (err) {
    next(err);
  }
};

const listReviewsAdmin = async (req, res, next) => {
  try {
    const { items, meta } = await listReviewsAdminService(req.query);
    sendSuccess(res, items, 200, meta);
  } catch (err) {
    next(err);
  }
};

const listAuditLogs = async (req, res, next) => {
  try {
    const { items, meta } = await listAuditLogsService(req.query);
    sendSuccess(res, items, 200, meta);
  } catch (err) {
    next(err);
  }
};

const getPlatformSettings = async (_req, res, next) => {
  try {
    const settings = await getPlatformSettingsService();
    sendSuccess(res, settings);
  } catch (err) {
    next(err);
  }
};

const updatePlatformSettings = async (req, res, next) => {
  try {
    const settings = await updatePlatformSettingsService(req.user._id, req.body, req);
    sendSuccess(res, settings);
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getDashboardStats,
  listUsers,
  getUserById,
  suspendUser,
  restoreUser,
  getOwnerVerificationQueue,
  approveOwner,
  rejectOwner,
  requestOwnerInfo,
  getPropertyModerationQueue,
  approveProperty,
  rejectProperty,
  suspendProperty,
  listVisitsAdmin,
  listBookingsAdmin,
  listPaymentsAdmin,
  listDirectPaymentsAdmin,
  listDepositsAdmin,
  resolveDepositDispute,
  listSupportTicketsAdmin,
  listReviewsAdmin,
  listAuditLogs,
  getPlatformSettings,
  updatePlatformSettings,
};
