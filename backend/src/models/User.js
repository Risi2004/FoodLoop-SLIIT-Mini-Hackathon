const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { 
  USER_ROLES, 
  DONOR_TYPES, 
  RECEIVER_TYPES, 
  VEHICLE_TYPES, 
  ACCOUNT_STATUS 
} = require('../config/constants');

// Schema for Cloudflare R2 file metadata
const FileAttachmentSchema = new mongoose.Schema({
  key: { type: String, required: true },
  url: { type: String, required: true },
  fileName: { type: String },
  mimeType: { type: String },
  size: { type: Number },
  uploadedAt: { type: Date, default: Date.now }
}, { _id: false });

const UserSchema = new mongoose.Schema({
  // Core Identifiers & Credentials
  role: {
    type: String,
    enum: Object.values(USER_ROLES),
    required: [true, 'Role is required']
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Please provide a valid email']
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: [6, 'Password must be at least 6 characters long'],
    select: false
  },
  contactNo: {
    type: String,
    trim: true
  },
  address: {
    type: String,
    trim: true
  },
  profilePhoto: {
    type: FileAttachmentSchema,
    default: null
  },
  // New sign-ups start PENDING until an admin reviews them. The default stays
  // VERIFIED so accounts made before approval existed keep working.
  status: {
    type: String,
    enum: Object.values(ACCOUNT_STATUS),
    default: ACCOUNT_STATUS.VERIFIED
  },
  // The admin's reason when an account is rejected or suspended, shown to its owner
  reviewNote: { type: String, trim: true, default: '' },
  reviewedAt: { type: Date, default: null },
  profileId: {
    type: mongoose.Schema.Types.ObjectId,
    refPath: 'role'
  },

  // Role: DONOR Specific Fields
  businessName: {
    type: String,
    trim: true
  },
  donorType: {
    type: String,
    enum: Object.values(DONOR_TYPES)
  },
  businessRegistrationDocument: {
    type: FileAttachmentSchema,
    default: null
  },
  addressProof: {
    type: FileAttachmentSchema,
    default: null
  },

  // Role: RECEIVER Specific Fields
  receiverName: {
    type: String,
    trim: true
  },
  receiverType: {
    type: String,
    enum: Object.values(RECEIVER_TYPES)
  },

  // Role: DRIVER Specific Fields
  driverName: {
    type: String,
    trim: true
  },
  vehicleType: {
    type: String,
    enum: Object.values(VEHICLE_TYPES)
  },
  vehicleNumber: {
    type: String,
    trim: true
  },
  nicFrontBack: {
    type: FileAttachmentSchema,
    default: null
  },
  drivingLicenseFrontBack: {
    type: FileAttachmentSchema,
    default: null
  },

  // Which kinds of notification stay off this person's phone or computer
  // (they still appear in the app), and how far "near you" reaches for new
  // jobs or food. Unset means everything is on, at the role's usual distance.
  notificationPrefs: {
    muted: { type: [String], default: undefined },
    nearbyKm: { type: Number, min: 1, max: 100 }
  },

  // Notification ids this user has cleared, so they stay cleared on every device
  dismissedNotifications: {
    type: [String],
    default: undefined,
    select: false
  },

  // Password Reset Tokens
  resetPasswordToken: String,
  resetPasswordExpire: Date,
  // Wrong passwords in a row, and when the account opens again after too many
  failedLogins: { type: Number, default: 0, select: false },
  lockUntil: { type: Date, default: null, select: false }
}, {
  timestamps: true,
  toJSON: {
    transform: function (doc, ret) {
      delete ret.password;
      delete ret.resetPasswordToken;
      delete ret.resetPasswordExpire;
      delete ret.failedLogins;
      delete ret.lockUntil;
      delete ret.dismissedNotifications;
      delete ret.__v;
      return ret;
    }
  }
});

// Pre-save password hashing hook
UserSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

// Instance method to compare password
UserSchema.methods.comparePassword = async function (candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

// Safe display name getter
UserSchema.virtual('displayName').get(function () {
  if (this.role === USER_ROLES.DONOR) return this.businessName;
  if (this.role === USER_ROLES.RECEIVER) return this.receiverName;
  if (this.role === USER_ROLES.DRIVER) return this.driverName;
  return 'Admin';
});

const User = mongoose.model('User', UserSchema);

module.exports = User;
