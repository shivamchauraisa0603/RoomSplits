const mongoose = require('mongoose');
const { VerificationStatus } = require('../constants/status');

const PropertySchema = new mongoose.Schema(
  {
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: ['pg', 'hostel'], required: true },
    name: { type: String, required: true, trim: true },
    description: { type: String },
    address: { type: String, required: true },
    city: { type: String, required: true, trim: true },
    locality: { type: String, required: true, trim: true },
    pincode: { type: String, required: true },
    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], required: true }, // [lng, lat]
    },
    gender: { type: String, enum: ['male', 'female', 'unisex'], required: true },
    rooms: [
      {
        type: { type: String, required: true },
        rent: { type: Number, required: true },
        deposit: { type: Number, required: true },
        capacity: { type: Number, required: true },
        available: { type: Number, required: true },
        amenities: [String],
      },
    ],
    additionalCharges: [{ label: String, amount: Number }],
    rules: [String],
    photos: [String],           // Cloudinary public_ids
    govtDocumentPublicId: { type: String }, // Private Cloudinary public_id for govt-recognised property paper
    govtDocumentUploadedAt: { type: Date },
    isPublished: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false },
    verificationStatus: {
      type: String,
      enum: Object.values(VerificationStatus),
      default: VerificationStatus.PENDING,
    },
    verifiedBadge: { type: Boolean, default: false },
    freeTrialBookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', default: null },
    freeTrialConsumed: { type: Boolean, default: false },
    adminNote: { type: String },
    termsAccepted: { type: Boolean, default: false },
    termsAcceptedAt: { type: Date },
    termsVersion: { type: String },
    termsAcceptedIp: { type: String },
    listingEmailSentAt: { type: Date },
    rating: { type: Number, default: 0, min: 0, max: 5 },
    reviewCount: { type: Number, default: 0 },
  },
  { timestamps: true },
);

PropertySchema.index({ location: '2dsphere' });
PropertySchema.index({ city: 1, locality: 1 });
PropertySchema.index({ ownerId: 1 });
PropertySchema.index({ verificationStatus: 1, isPublished: 1, isDeleted: 1 });

const Property = mongoose.model('Property', PropertySchema);

module.exports = { Property };
