'use strict';

const mongoose = require('mongoose');
const { Schema } = mongoose;

const VehicleSchema = new Schema(
  {
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true
    },
    name: {
      type: String,
      required: [true, 'Il nome del veicolo è obbligatorio'],
      trim: true,
      maxlength: [100, 'Il nome del veicolo non può superare 100 caratteri']
    },
    brand: {
      type: String,
      trim: true,
      maxlength: [80, 'La marca non può superare 80 caratteri'],
      default: ''
    },
    model: {
      type: String,
      trim: true,
      maxlength: [80, 'Il modello non può superare 80 caratteri'],
      default: ''
    },
    year: {
      type: Number,
      min: [1950, 'L\'anno deve essere successivo al 1950'],
      max: [2100, 'L\'anno non può superare il 2100'],
      default: null
    },
    market: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: [8, 'Il mercato non può superare 8 caratteri'],
      default: 'IT'
    },
    distanceUnit: {
      type: String,
      enum: ['km', 'mi'],
      default: 'km'
    },
    volumeUnit: {
      type: String,
      enum: ['L', 'gal'],
      default: 'L'
    },
    currency: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: [3, 'La valuta deve usare un codice ISO di 3 lettere'],
      default: 'EUR'
    },
    vin: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: [17, 'Il VIN non può superare 17 caratteri'],
      default: ''
    },
    plate: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: [16, 'La targa non può superare 16 caratteri'],
      default: ''
    }
  },
  { timestamps: true }
);

VehicleSchema.index({ ownerId: 1, name: 1 });

VehicleSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    _id: this._id,
    name: this.name,
    brand: this.brand,
    model: this.model,
    year: this.year,
    market: this.market,
    distanceUnit: this.distanceUnit,
    volumeUnit: this.volumeUnit,
    currency: this.currency,
    hasVin: Boolean(this.vin),
    hasPlate: Boolean(this.plate)
  };
};

const Vehicle = mongoose.models.Vehicle || mongoose.model('Vehicle', VehicleSchema);

module.exports = Vehicle;
