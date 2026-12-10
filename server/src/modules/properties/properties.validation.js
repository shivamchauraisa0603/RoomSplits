const { z } = require('zod');

const roomSchema = z.object({
  type: z.string().min(1).max(60),
  rent: z.number().positive(),
  deposit: z.number().nonnegative(),
  capacity: z.number().int().positive(),
  available: z.number().int().nonnegative(),
  amenities: z.array(z.string()).default([]),
});

const additionalChargeSchema = z.object({
  label: z.string().min(1).max(80),
  amount: z.number().nonnegative(),
});

const createPropertySchema = z.object({
  type: z.enum(['pg', 'hostel']),
  name: z.string().min(3).max(120),
  description: z.string().max(2000).optional(),
  address: z.string().min(5).max(300),
  city: z.string().min(2).max(80),
  locality: z.string().min(2).max(100),
  pincode: z.string().regex(/^\d{6}$/, 'Invalid 6-digit pincode'),
  coordinates: z
    .tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)])
    .describe('[longitude, latitude]'),
  gender: z.enum(['male', 'female', 'unisex']),
  rooms: z.array(roomSchema).min(1, 'At least one room type is required'),
  additionalCharges: z.array(additionalChargeSchema).default([]),
  rules: z.array(z.string()).default([]),
  termsAccepted: z.literal(true, {
    errorMap: () => ({
      message: 'Please read and agree to the RoomSplits Owner Terms & Conditions to complete listing',
    }),
  }),
  termsVersion: z.string().max(40).optional(),
});

const updatePropertySchema = createPropertySchema.omit({ termsAccepted: true, termsVersion: true }).partial();

const searchPropertiesSchema = z.object({
  city: z.string().optional(),
  locality: z.string().optional(),
  q: z.string().optional(),
  type: z.enum(['pg', 'hostel']).optional(),
  gender: z.enum(['male', 'female', 'unisex']).optional(),
  minRent: z.coerce.number().nonnegative().optional(),
  maxRent: z.coerce.number().positive().optional(),
  amenities: z.string().optional(), // comma-separated
  verifiedOnly: z.enum(['true', 'false']).optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  radiusKm: z.coerce.number().positive().max(100).optional(),
  sort: z.enum(['rent_asc', 'rent_desc', 'rating', 'newest']).optional(),
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(50).optional(),
});

const comparePropertiesSchema = z.object({
  ids: z.string().min(1, 'Provide 2 to 4 comma-separated property IDs'),
});

module.exports = {
  createPropertySchema,
  updatePropertySchema,
  searchPropertiesSchema,
  comparePropertiesSchema,
};
