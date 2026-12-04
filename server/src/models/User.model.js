const mongoose = require('mongoose');
const { Role } = require('../constants/roles');

const UserSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    mobile: { type: String, trim: true },
    email: { type: String, lowercase: true, trim: true },
    passwordHash: { type: String },
    role: { type: String, enum: Object.values(Role), required: true },
    isVerified: { type: Boolean, default: false },
    isSuspended: { type: Boolean, default: false },
    mobileVerifiedAt: { type: Date },
    emailVerifiedAt: { type: Date },
  },
  { timestamps: true },
);

UserSchema.index({ mobile: 1 }, { unique: true, sparse: true });
UserSchema.index({ email: 1 }, { unique: true, sparse: true });
UserSchema.index({ role: 1 });

const User = mongoose.model('User', UserSchema);

module.exports = { User };
