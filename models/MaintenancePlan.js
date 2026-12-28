'use strict';

const mongoose = require('mongoose');
const { Schema } = mongoose;

const MaintenancePlanSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    vehicleId: { type: Schema.Types.ObjectId, ref: 'Vehicle', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    category: { type: String, trim: true, default: 'Altro' },
    intervalMonths: { type: Number, min: 1, max: 120, default: null },
    intervalKm: { type: Number, min: 1, max: 2000000, default: null },
    source: { type: String, trim: true, maxlength: 200, default: '' },
    active: { type: Boolean, default: true },
    lastServiceDate: { type: Date, default: null },
    lastServiceKm: { type: Number, default: null }
  },
  { timestamps: true }
);

const MaintenancePlan = mongoose.models.MaintenancePlan || mongoose.model('MaintenancePlan', MaintenancePlanSchema);

module.exports = MaintenancePlan;
