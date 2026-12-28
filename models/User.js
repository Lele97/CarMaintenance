'use strict';

const mongoose = require('mongoose');
const { Schema } = mongoose;

const UserSchema = new Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      maxlength: 254
    },
    name: {
      type: String,
      trim: true,
      maxlength: 80,
      default: ''
    },
    passwordHash: {
      type: String,
      required: true
    },
    recoveryTokenHash: {
      type: String,
      default: null
    },
    recoveryExpiresAt: {
      type: Date,
      default: null
    },
    consents: {
      notifications: { type: Boolean, default: false },
      vin: { type: Boolean, default: false },
      plate: { type: Boolean, default: false },
      documents: { type: Boolean, default: false }
    }
  },
  { timestamps: true }
);

const User = mongoose.models.User || mongoose.model('User', UserSchema);

module.exports = User;
