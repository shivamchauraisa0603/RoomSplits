const VerificationStatus = Object.freeze({
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  MORE_INFO_REQUIRED: 'more_info_required',
});

const VisitStatus = Object.freeze({
  PENDING: 'pending',
  CONFIRMED: 'confirmed',
  RESCHEDULED: 'rescheduled',
  CANCELLED: 'cancelled',
  COMPLETED: 'completed',
});

const BookingStatus = Object.freeze({
  PENDING: 'pending',
  ACCEPTED: 'accepted',
  REJECTED: 'rejected',
  CANCELLED: 'cancelled',
  CHECKED_IN: 'checked_in',
  COMPLETED: 'completed',
});

const PaymentType = Object.freeze({
  VISIT_FEE: 'visit_fee',
  BOOKING_TOKEN: 'booking_token',
  RENT: 'rent',
  DEPOSIT: 'deposit',
  PLATFORM_FEE: 'platform_fee',
  REFUND: 'refund',
});

const DirectPaymentPurpose = Object.freeze({
  MOVE_IN: 'move_in',
  MONTHLY_RENT: 'monthly_rent',
  DEPOSIT_TOPUP: 'deposit_topup',
});

const DirectPaymentStatus = Object.freeze({
  SUBMITTED_UTR: 'submitted_utr',
  OWNER_CONFIRMED: 'owner_confirmed',
  MISMATCH_FLAGGED: 'mismatch_flagged',
});

const PaymentStatus = Object.freeze({
  PENDING: 'pending',
  CAPTURED: 'captured',
  FAILED: 'failed',
  REFUNDED: 'refunded',
  PARTIALLY_REFUNDED: 'partially_refunded',
});

const DepositStatus = Object.freeze({
  HELD: 'held',
  SETTLEMENT_PROPOSED: 'settlement_proposed',
  DISPUTED: 'disputed',
  SETTLED: 'settled',
  REFUNDED: 'refunded',
});

const TicketStatus = Object.freeze({
  OPEN: 'open',
  IN_PROGRESS: 'in_progress',
  RESOLVED: 'resolved',
  CLOSED: 'closed',
});

const TicketCategory = Object.freeze({
  VISIT: 'visit',
  BOOKING: 'booking',
  PAYMENT: 'payment',
  DEPOSIT: 'deposit',
  LISTING: 'listing',
  OTHER: 'other',
});

const InspectionType = Object.freeze({
  MOVE_IN: 'move_in',
  MOVE_OUT: 'move_out',
});

const VISIT_FEE_AMOUNT = 9;

module.exports = {
  VerificationStatus,
  VisitStatus,
  BookingStatus,
  PaymentType,
  DirectPaymentPurpose,
  DirectPaymentStatus,
  PaymentStatus,
  DepositStatus,
  TicketStatus,
  TicketCategory,
  InspectionType,
  VISIT_FEE_AMOUNT,
};
