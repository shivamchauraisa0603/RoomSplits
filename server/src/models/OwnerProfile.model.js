const mongoose = require('mongoose');
const { VerificationStatus } = require('../constants/status');

const OwnerProfileSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    businessName: { type: String, trim: true },
    upiId: { type: String, trim: true },
    bankAccountHolder: { type: String, trim: true },
    bankAccountNumber: { type: String, trim: true },
    ifscCode: { type: String, trim: true, uppercase: true },
    usedFreeTrialKeys: { type: [String], default: [] },
    verificationStatus: {
      type: String,
      enum: Object.values(VerificationStatus),
      default: VerificationStatus.PENDING,
    },
    idDocumentPublicId: { type: String },       // Aadhaar Card (Cloudinary public_id)
    panDocumentPublicId: { type: String },      // PAN Card (Cloudinary public_id)
    ownerPhotoPublicId: { type: String },       // Owner Live/Passport Photo (Cloudinary public_id)
    authorityDocumentPublicId: { type: String },
    adminReviewNote: { type: String },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date },
  },
  { timestamps: true },
);

const OwnerProfile = mongoose.model('OwnerProfile', OwnerProfileSchema);

module.exports = { OwnerProfile };
