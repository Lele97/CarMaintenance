'use strict';

const mongoose = require('mongoose');
const { Schema } = mongoose;

const DeadlineSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    vehicleId: { type: Schema.Types.ObjectId, ref: 'Vehicle', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    dueDate: { type: Date, required: true },
    country: { type: String, trim: true, uppercase: true, maxlength: 8, default: '' },
    region: { type: String, trim: true, maxlength: 80, default: '' },
    reminderDays: { type: Number, min: 0, max: 365, default: 30 },
    officialSource: { type: String, trim: true, maxlength: 200, default: '' },
    officialUrl: { type: String, trim: true, maxlength: 300, default: '' },
    notes: { type: String, trim: true, maxlength: 500, default: '' }
  },
  { timestamps: true }
);

const Deadline = mongoose.models.Deadline || mongoose.model('Deadline', DeadlineSchema);

module.exports = Deadline;
