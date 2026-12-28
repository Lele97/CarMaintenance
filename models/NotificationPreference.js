'use strict';

const mongoose = require('mongoose');
const { Schema } = mongoose;

const NotificationPreferenceSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    enabled: { type: Boolean, default: false },
    channel: { type: String, enum: ['in-app', 'email'], default: 'in-app' },
    leadDays: { type: Number, min: 0, max: 90, default: 14 },
    quietHoursStart: { type: String, default: '22:00' },
    quietHoursEnd: { type: String, default: '07:00' },
    timeZone: { type: String, default: 'Europe/Rome' },
    consentedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

const NotificationPreference = mongoose.models.NotificationPreference
  || mongoose.model('NotificationPreference', NotificationPreferenceSchema);

module.exports = NotificationPreference;
