'use strict';

const mongoose = require('mongoose');
const { Schema } = mongoose;

const UserPreferenceSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', default: null, unique: true, sparse: true },
    locale: { type: String, enum: ['it', 'en'], default: 'it' },
    distanceUnit: { type: String, enum: ['km', 'mi'], default: 'km' },
    volumeUnit: { type: String, enum: ['L', 'gal'], default: 'L' },
    currency: { type: String, default: 'EUR', uppercase: true, maxlength: 3 },
    timeZone: { type: String, default: 'Europe/Rome' }
  },
  { timestamps: true }
);

const UserPreference = mongoose.models.UserPreference
  || mongoose.model('UserPreference', UserPreferenceSchema);

module.exports = UserPreference;
