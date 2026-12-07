const { z } = require('zod');
const { DirectPaymentPurpose } = require('../../constants/status');

const createBookingSchema = z.object({
  propertyId: z.string().min(1),
  roomType: z.string().min(1).max(60),
  checkInDate: z.coerce.date().optional(),
});

const rejectBookingSchema = z.object({
  reason: z.string().min(3).max(500).optional(),
});

const submitDirectPaymentSchema = z.object({
  purpose: z.enum([
    DirectPaymentPurpose.MOVE_IN,
    DirectPaymentPurpose.MONTHLY_RENT,
    DirectPaymentPurpose.DEPOSIT_TOPUP,
  ]),
  utrNumber: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase())
    .refine(
      (v) => /^[A-Z0-9]{10,25}$/.test(v),
      'UTR / Reference ID must be 10–25 letters or digits',
    ),
  billingMonth: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}$/, 'Billing month must be YYYY-MM')
    .optional(),
  amount: z.coerce.number().positive().optional(),
  studentNote: z.string().trim().max(400).optional(),
});

const confirmDirectPaymentSchema = z.object({
  note: z.string().trim().max(400).optional(),
});

const flagDirectPaymentSchema = z.object({
  reason: z.string().trim().min(3, 'Enter a reason (min 3 characters)').max(400),
});

module.exports = {
  createBookingSchema,
  rejectBookingSchema,
  submitDirectPaymentSchema,
  confirmDirectPaymentSchema,
  flagDirectPaymentSchema,
};
