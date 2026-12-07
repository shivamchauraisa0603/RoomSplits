const { z } = require('zod');

const createSlotSchema = z.object({
  date: z.coerce.date(),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:mm format'),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:mm format'),
  maxBookings: z.number().int().positive().max(50).default(5),
});

const updateSlotSchema = createSlotSchema.partial().extend({
  isActive: z.boolean().optional(),
});

const createVisitSchema = z.object({
  propertyId: z.string().min(1),
  slotId: z.string().min(1),
  idempotencyKey: z.string().min(8).max(128).optional(),
});

const { verifyPaymentSchema } = require('../payments/payments.validation');

const payVisitSchema = verifyPaymentSchema;

const cancelVisitSchema = z.object({
  reason: z.string().min(3).max(300).optional(),
});

const rescheduleVisitSchema = z.object({
  newSlotId: z.string().min(1),
});

module.exports = {
  createSlotSchema,
  updateSlotSchema,
  createVisitSchema,
  payVisitSchema,
  cancelVisitSchema,
  rescheduleVisitSchema,
};
