'use strict';

const mongoose = require('mongoose');
const { Schema } = mongoose;

const NotificationDeliverySchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    idempotencyKey: { type: String, required: true, unique: true },
    channel: { type: String, required: true },
    subject: { type: String, required: true },
    status: { type: String, enum: ['pending', 'sent', 'failed', 'skipped'], default: 'pending' },
    attempts: { type: Number, default: 0 },
    lastError: { type: String, default: '' },
    scheduledFor: { type: Date, required: true },
    sentAt: { type: Date, default: null }
  },
  { timestamps: true }
);

const NotificationDelivery = mongoose.models.NotificationDelivery
  || mongoose.model('NotificationDelivery', NotificationDeliverySchema);

module.exports = NotificationDelivery;
