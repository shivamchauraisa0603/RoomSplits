const { z } = require('zod');

const UPI_REGEX = /^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9.-]{2,}$/;
const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;

const payoutFields = {
  businessName: z.string().min(2).max(120).optional(),
  upiId: z
    .string()
    .trim()
    .regex(UPI_REGEX, 'Enter a valid UPI ID (e.g. hostel@okicici)')
    .optional(),
  bankAccountHolder: z.string().trim().min(2).max(120).optional(),
  bankAccountNumber: z
    .string()
    .trim()
    .regex(/^\d{9,18}$/, 'Bank account number must be 9 to 18 digits')
    .optional(),
  ifscCode: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase())
    .refine((v) => IFSC_REGEX.test(v), 'Invalid 11-character IFSC code')
    .optional(),
};

const applyOwnerSchema = z.object(payoutFields);
const updateOwnerProfileSchema = z.object(payoutFields);

module.exports = { applyOwnerSchema, updateOwnerProfileSchema };
