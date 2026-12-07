const { Router } = require('express');
const {
  getBookingQuote,
  createBooking,
  listMyBookings,
  getBookingById,
  cancelBooking,
  listOwnerBookings,
  acceptBooking,
  rejectBooking,
  checkInBooking,
  checkOutBooking,
  uploadAgreement,
  listDirectPaymentsForBooking,
  submitDirectPayment,
  confirmDirectPayment,
  flagDirectPayment,
} = require('./bookings.controller');
const { authenticate } = require('../../middleware/auth.middleware');
const { requireRole } = require('../../middleware/role.middleware');
const { validate } = require('../../middleware/validate.middleware');
const { documentUpload } = require('../../middleware/upload.middleware');
const { Role } = require('../../constants/roles');
const {
  createBookingSchema,
  rejectBookingSchema,
  submitDirectPaymentSchema,
  confirmDirectPaymentSchema,
  flagDirectPaymentSchema,
} = require('./bookings.validation');

const router = Router();

router.use(authenticate);

// Preview quote for a property room (1st student free vs 40% commission)
router.get('/quote', getBookingQuote);

// Owner routes (must be before /:id)
router.get('/owner/requests', requireRole(Role.OWNER), listOwnerBookings);
router.post('/owner/:id/accept', requireRole(Role.OWNER), acceptBooking);
router.post('/owner/:id/reject', requireRole(Role.OWNER), validate(rejectBookingSchema), rejectBooking);
router.post('/owner/:id/check-in', requireRole(Role.OWNER), checkInBooking);
router.post('/owner/:id/check-out', requireRole(Role.OWNER), checkOutBooking);
router.post(
  '/owner/direct-payments/:directPaymentId/confirm',
  requireRole(Role.OWNER),
  validate(confirmDirectPaymentSchema),
  confirmDirectPayment,
);
router.post(
  '/owner/direct-payments/:directPaymentId/flag',
  requireRole(Role.OWNER),
  validate(flagDirectPaymentSchema),
  flagDirectPayment,
);

// Agreement upload (owner)
router.post(
  '/:id/upload-agreement',
  requireRole(Role.OWNER),
  documentUpload.single('agreement'),
  uploadAgreement,
);

// Direct Student -> Owner UPI payments
router.get('/:id/direct-payments', listDirectPaymentsForBooking);
router.post(
  '/:id/direct-payments',
  requireRole(Role.STUDENT),
  documentUpload.single('proof'),
  validate(submitDirectPaymentSchema),
  submitDirectPayment,
);

// Student routes
router.post('/', requireRole(Role.STUDENT), validate(createBookingSchema), createBooking);
router.get('/', requireRole(Role.STUDENT), listMyBookings);
router.post('/:id/cancel', requireRole(Role.STUDENT), cancelBooking);

// Shared detail route (IDOR-checked in service)
router.get('/:id', getBookingById);

module.exports = router;
