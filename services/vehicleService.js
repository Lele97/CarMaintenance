'use strict';

const mongoose = require('mongoose');
const Vehicle = require('../models/Vehicle');
const Intervention = require('../models/Intervention');
const { isDBConnected } = require('../config/database');

function ownerFilter(ownerId) {
  return ownerId ? { ownerId } : { $or: [{ ownerId: null }, { ownerId: { $exists: false } }] };
}

function isValidId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

function sanitizeVehicleInput(body = {}) {
  const errors = {};
  const name = String(body.name || '').trim();
  if (!name) errors.name = 'Il nome del veicolo è obbligatorio';
  if (name.length > 100) errors.name = 'Il nome del veicolo non può superare 100 caratteri';

  const year = body.year === '' || body.year == null ? null : Number(body.year);
  if (year != null && (!Number.isInteger(year) || year < 1950 || year > 2100)) {
    errors.year = 'L\'anno deve essere compreso tra 1950 e 2100';
  }

  const vin = String(body.vin || '').trim().toUpperCase();
  if (vin && !/^[A-HJ-NPR-Z0-9]{11,17}$/.test(vin)) {
    errors.vin = 'Il VIN deve contenere da 11 a 17 caratteri validi';
  }

  const plate = String(body.plate || '').trim().toUpperCase();
  if (plate.length > 16) errors.plate = 'La targa non può superare 16 caratteri';

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    data: {
      name,
      brand: String(body.brand || '').trim().slice(0, 80),
      model: String(body.model || '').trim().slice(0, 80),
      year,
      market: String(body.market || 'IT').trim().toUpperCase().slice(0, 8) || 'IT',
      distanceUnit: body.distanceUnit === 'mi' ? 'mi' : 'km',
      volumeUnit: body.volumeUnit === 'gal' ? 'gal' : 'L',
      currency: String(body.currency || 'EUR').trim().toUpperCase().slice(0, 3) || 'EUR',
      vin,
      plate
    }
  };
}

async function listVehicles(ownerId) {
  if (!isDBConnected()) return [];
  return Vehicle.find(ownerFilter(ownerId)).sort({ name: 1 }).lean().exec();
}

async function getVehicle(id, ownerId) {
  if (!isValidId(id) || !isDBConnected()) return null;
  return Vehicle.findOne({ _id: id, ...ownerFilter(ownerId) }).lean().exec();
}

async function createVehicle(payload, ownerId) {
  const vehicle = new Vehicle({ ...payload, ownerId: ownerId || null });
  return vehicle.save();
}

async function updateVehicle(id, payload, ownerId) {
  if (!isValidId(id)) return null;
  return Vehicle.findOneAndUpdate(
    { _id: id, ...ownerFilter(ownerId) },
    payload,
    { new: true, runValidators: true }
  ).lean().exec();
}

async function deleteVehicle(id, ownerId) {
  if (!isValidId(id)) return null;
  const vehicle = await Vehicle.findOneAndDelete({ _id: id, ...ownerFilter(ownerId) }).lean().exec();
  if (vehicle) {
    await Intervention.updateMany({ vehicleId: vehicle._id }, { $unset: { vehicleId: 1 } });
  }
  return vehicle;
}

async function migrateInterventionsToVehicles(ownerId) {
  if (!isDBConnected()) return { created: 0, linked: 0 };

  const query = {
    $and: [
      ownerFilter(ownerId),
      { $or: [{ vehicleId: null }, { vehicleId: { $exists: false } }] }
    ]
  };
  const orphans = await Intervention.find(query).lean().exec();
  if (orphans.length === 0) return { created: 0, linked: 0 };

  const names = [...new Set(orphans.map((item) => (item.veicolo || 'Veicolo Principale').trim() || 'Veicolo Principale'))];
  let created = 0;
  let linked = 0;

  for (const name of names) {
    let vehicle = await Vehicle.findOne({ name, ...ownerFilter(ownerId) }).exec();
    if (!vehicle) {
      vehicle = await createVehicle({
        name,
        brand: '',
        model: '',
        year: null,
        market: 'IT',
        distanceUnit: 'km',
        volumeUnit: 'L',
        currency: 'EUR'
      }, ownerId);
      created += 1;
    }

    const result = await Intervention.updateMany(
      { ...query, veicolo: name === 'Veicolo Principale' ? { $in: [name, '', null] } : name },
      { $set: { vehicleId: vehicle._id, veicolo: name, ownerId: ownerId || null } }
    );
    linked += result.modifiedCount || 0;
  }

  return { created, linked };
}

async function ensureDefaultVehicle(ownerId) {
  await migrateInterventionsToVehicles(ownerId);
  const vehicles = await listVehicles(ownerId);
  if (vehicles.length > 0) return vehicles[0];
  return createVehicle({
    name: 'Veicolo Principale',
    brand: '',
    model: '',
    market: 'IT'
  }, ownerId);
}

module.exports = {
  isValidId,
  sanitizeVehicleInput,
  listVehicles,
  getVehicle,
  createVehicle,
  updateVehicle,
  deleteVehicle,
  migrateInterventionsToVehicles,
  ensureDefaultVehicle,
  ownerFilter
};
