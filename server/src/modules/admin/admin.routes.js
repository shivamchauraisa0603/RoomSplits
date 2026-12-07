const { Router } = require('express');
const {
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
} = require('./admin.controller');
const { authenticate } = require('../../middleware/auth.middleware');
const { requireRole } = require('../../middleware/role.middleware');
const { validate } = require('../../middleware/validate.middleware');
const { Role } = require('../../constants/roles');
const {
  reviewNoteSchema,
  optionalNoteSchema,
  resolveDepositSchema,
  updateSettingsSchema,
} = require('./admin.validation');

const router = Router();

router.use(authenticate, requireRole(Role.ADMIN));

// Dashboard
router.get('/dashboard', getDashboardStats);

// User management
router.get('/users', listUsers);
router.get('/users/:id', getUserById);
router.post('/users/:id/suspend', validate(optionalNoteSchema), suspendUser);
router.post('/users/:id/restore', validate(optionalNoteSchema), restoreUser);

// Owner verification queue
router.get('/owners/verification-queue', getOwnerVerificationQueue);
router.post('/owners/:id/approve', validate(optionalNoteSchema), approveOwner);
router.post('/owners/:id/reject', validate(reviewNoteSchema), rejectOwner);
router.post('/owners/:id/request-info', validate(reviewNoteSchema), requestOwnerInfo);

// Property moderation queue
router.get('/properties/moderation-queue', getPropertyModerationQueue);
router.post('/properties/:id/approve', validate(optionalNoteSchema), approveProperty);
router.post('/properties/:id/reject', validate(reviewNoteSchema), rejectProperty);
router.post('/properties/:id/suspend', validate(reviewNoteSchema), suspendProperty);

// Monitoring queues
router.get('/visits', listVisitsAdmin);
router.get('/bookings', listBookingsAdmin);
router.get('/payments', listPaymentsAdmin);
router.get('/direct-payments', listDirectPaymentsAdmin);

// Deposit & dispute queue
router.get('/deposits', listDepositsAdmin);
router.post('/deposits/:id/resolve', validate(resolveDepositSchema), resolveDepositDispute);

// Support, reviews, audit & settings
router.get('/support/tickets', listSupportTicketsAdmin);
router.get('/reviews', listReviewsAdmin);
router.get('/audit-logs', listAuditLogs);
router.get('/settings', getPlatformSettings);
router.patch('/settings', validate(updateSettingsSchema), updatePlatformSettings);

module.exports = router;
