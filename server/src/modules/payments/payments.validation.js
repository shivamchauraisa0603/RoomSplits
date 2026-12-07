const { z } = require('zod');
const { PaymentType } = require('../../constants/status');

const createOrderSchema = z.object({
  type: z.enum(Object.values(PaymentType)),
  amount: z.number().positive().optional(),
  refEntityType: z.enum(['VisitRequest', 'Booking', 'Deposit']).optional(),
  refEntityId: z.string().optional(),
  idempotencyKey: z.string().min(8).max(128).optional(),
});

const verifyPaymentSchema = z.union([
  z.object({
    provider: z.literal('cashfree').optional(),
    cashfreeOrderId: z.string().min(1),
    providerOrderId: z.string().min(1).optional(),
  }),
  z.object({
    providerOrderId: z.string().min(1),
  }),
  z.object({
    razorpayOrderId: z.string().min(1),
    razorpayPaymentId: z.string().min(1),
    razorpaySignature: z.string().min(1),
  }),
]);

module.exports = { createOrderSchema, verifyPaymentSchema };
