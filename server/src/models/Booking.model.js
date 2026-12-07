const mongoose = require('mongoose');
const { BookingStatus } = require('../constants/status');

const BookingSchema = new mongoose.Schema(
  {
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    propertyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    roomType: { type: String, required: true },
    status: {
      type: String,
      enum: Object.values(BookingStatus),
      default: BookingStatus.PENDING,
    },
    checkInDate: { type: Date },
    checkOutDate: { type: Date },
    rentAmount: { type: Number, required: true },
    depositAmount: { type: Number, required: true },
    isCommissionWaived: { type: Boolean, default: false },
    commissionRate: { type: Number, default: 0 },
    commissionAmount: { type: Number, default: 0 },
    commissionPaid: { type: Boolean, default: false },
    commissionPaymentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment' },
    ownerDirectDueAmount: { type: Number, default: 0 },
    ownerDirectPaid: { type: Boolean, default: false },
    agreementPublicId: { type: String },     // Cloudinary public_id
    rejectionReason: { type: String },
  },
  { timestamps: true },
);

BookingSchema.index({ studentId: 1 });
BookingSchema.index({ ownerId: 1 });
BookingSchema.index({ propertyId: 1 });

const Booking = mongoose.model('Booking', BookingSchema);

module.exports = { Booking };
