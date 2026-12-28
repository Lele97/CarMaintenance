'use strict';

const mongoose = require('mongoose');
const { Schema } = mongoose;

const FuelEntrySchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    vehicleId: { type: Schema.Types.ObjectId, ref: 'Vehicle', required: true, index: true },
    date: { type: Date, required: true },
    odometer: { type: Number, required: true, min: 0, max: 2000000 },
    liters: { type: Number, required: true, min: 0.01, max: 1000 },
    pricePerLiter: { type: Number, required: true, min: 0, max: 100 },
    totalCost: { type: Number, required: true, min: 0, max: 100000 },
    currency: { type: String, default: 'EUR', uppercase: true, maxlength: 3 },
    volumeUnit: { type: String, enum: ['L', 'gal'], default: 'L' },
    distanceUnit: { type: String, enum: ['km', 'mi'], default: 'km' },
    note: { type: String, trim: true, maxlength: 500, default: '' }
  },
  { timestamps: true }
);

FuelEntrySchema.index({ vehicleId: 1, date: -1 });

const FuelEntry = mongoose.models.FuelEntry || mongoose.model('FuelEntry', FuelEntrySchema);

module.exports = FuelEntry;
