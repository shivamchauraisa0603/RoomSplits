const mongoose = require('mongoose');
const { DirectPaymentPurpose, DirectPaymentStatus } = require('../constants/status');

const DirectPaymentSchema = new mongoose.Schema(
  {
    bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true },
    propertyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    purpose: {
      type: String,
      enum: Object.values(DirectPaymentPurpose),
      required: true,
    },
    billingMonth: { type: String, trim: true }, // e.g. '2027-01' for monthly_rent
    amount: { type: Number, required: true, min: 1 },
    ownerUpiId: { type: String, trim: true },
    utrNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    proofPublicId: { type: String },
    status: {
      type: String,
      enum: Object.values(DirectPaymentStatus),
      default: DirectPaymentStatus.SUBMITTED_UTR,
    },
    studentNote: { type: String, trim: true, maxlength: 400 },
    ownerNote: { type: String, trim: true, maxlength: 400 },
    confirmedAt: { type: Date },
    confirmedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

DirectPaymentSchema.index({ bookingId: 1, createdAt: -1 });
DirectPaymentSchema.index({ ownerId: 1, createdAt: -1 });
DirectPaymentSchema.index({ studentId: 1, createdAt: -1 });
DirectPaymentSchema.index({ utrNumber: 1 }, { unique: true });

const DirectPayment = mongoose.model('DirectPayment', DirectPaymentSchema);

module.exports = { DirectPayment };
