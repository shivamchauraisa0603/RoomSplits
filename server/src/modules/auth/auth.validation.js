const { z } = require('zod');

const sendOtpSchema = z
  .object({
    mobile: z.string().regex(/^[6-9]\d{9}$/, 'Invalid Indian mobile number').optional(),
    email: z.string().trim().toLowerCase().email('Invalid email address').optional(),
    mode: z.enum(['login', 'register']).optional(),
  })
  .refine((data) => Boolean(data.mobile || data.email), {
    message: 'Provide a valid mobile number or email address',
  });

const verifyOtpSchema = z
  .object({
    mobile: z.string().regex(/^[6-9]\d{9}$/, 'Invalid Indian mobile number').optional(),
    email: z.string().trim().toLowerCase().email('Invalid email address').optional(),
    otp: z.string().length(6, 'OTP must be 6 digits'),
  })
  .refine((data) => Boolean(data.mobile || data.email), {
    message: 'Provide a valid mobile number or email address',
  });

const registerSchema = z
  .object({
    name: z.string().min(2, 'Name must be at least 2 characters').max(80),
    mobile: z.string().regex(/^[6-9]\d{9}$/, 'Invalid Indian mobile number').optional(),
    email: z.string().trim().toLowerCase().email('Invalid email address').optional(),
    otp: z.string().length(6, 'OTP must be 6 digits'),
    otpChannel: z.enum(['email', 'mobile']).optional(),
    role: z.enum(['student', 'owner']),
  })
  .refine((data) => Boolean(data.mobile || data.email), {
    message: 'Provide either a mobile number or an email address',
  })
  .refine((data) => data.role !== 'owner' || Boolean(data.mobile), {
    message: '10-digit mobile number is required for Owner registration',
    path: ['mobile'],
  });

const refreshSchema = z.object({
  refreshToken: z.string().min(1),
});

const adminLoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

module.exports = {
  sendOtpSchema,
  verifyOtpSchema,
  registerSchema,
  refreshSchema,
  adminLoginSchema,
};
