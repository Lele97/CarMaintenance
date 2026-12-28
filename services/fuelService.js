'use strict';

const FuelEntry = require('../models/FuelEntry');
const Expense = require('../models/Expense');
const Intervention = require('../models/Intervention');
const { isDBConnected } = require('../config/database');
const { ownerFilter } = require('./vehicleService');
const { parseCalendarDate } = require('../utils/dates');
const { parseDecimal } = require('../utils/format');

function validateFuelPayload(body = {}) {
  const errors = {};
  const date = parseCalendarDate(body.date);
  if (!date) errors.date = 'La data del rifornimento non è valida';

  const odometer = parseDecimal(body.odometer);
  if (!Number.isFinite(odometer) || odometer < 0 || odometer > 2000000) {
    errors.odometer = 'L\'odometro deve essere compreso tra 0 e 2.000.000';
  }

  const liters = parseDecimal(body.liters);
  if (!Number.isFinite(liters) || liters <= 0 || liters > 1000) {
    errors.liters = 'I litri devono essere maggiori di 0 e non superiori a 1.000';
  }

  const pricePerLiter = parseDecimal(body.pricePerLiter);
  if (!Number.isFinite(pricePerLiter) || pricePerLiter < 0 || pricePerLiter > 100) {
    errors.pricePerLiter = 'Il prezzo deve essere compreso tra 0 e 100';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    data: {
      date,
      odometer: Math.round(odometer),
      liters: Math.round(liters * 100) / 100,
      pricePerLiter: Math.round(pricePerLiter * 1000) / 1000,
      totalCost: Math.round(liters * pricePerLiter * 100) / 100,
      note: String(body.note || '').trim().slice(0, 500)
    }
  };
}

function validateExpensePayload(body = {}) {
  const errors = {};
  const date = parseCalendarDate(body.date);
  if (!date) errors.date = 'La data della spesa non è valida';
  const amount = parseDecimal(body.amount);
  if (!Number.isFinite(amount) || amount < 0) errors.amount = 'L\'importo non è valido';
  const category = String(body.category || '').trim();
  if (!Expense.EXPENSE_CATEGORIES.includes(category)) {
    errors.category = 'Categoria di spesa non valida';
  }
  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    data: {
      date,
      amount: Math.round(amount * 100) / 100,
      category,
      recurring: body.recurring === true || body.recurring === 'true' || body.recurring === 'on',
      note: String(body.note || '').trim().slice(0, 500)
    }
  };
}

async function listFuel(vehicleId, ownerId) {
  if (!isDBConnected()) return [];
  const query = { ...ownerFilter(ownerId) };
  if (vehicleId) query.vehicleId = vehicleId;
  return FuelEntry.find(query).sort({ date: -1 }).lean().exec();
}

async function createFuel(payload, ownerId) {
  return new FuelEntry({ ...payload, ownerId: ownerId || null }).save();
}

async function listExpenses(vehicleId, ownerId) {
  if (!isDBConnected()) return [];
  const query = { ...ownerFilter(ownerId) };
  if (vehicleId) query.vehicleId = vehicleId;
  return Expense.find(query).sort({ date: -1 }).lean().exec();
}

async function createExpense(payload, ownerId) {
  return new Expense({ ...payload, ownerId: ownerId || null }).save();
}

async function calculateTco({ vehicleId, ownerId }) {
  const [fuel, expenses, interventions] = await Promise.all([
    listFuel(vehicleId, ownerId),
    listExpenses(vehicleId, ownerId),
    isDBConnected()
      ? Intervention.find({ ...ownerFilter(ownerId), ...(vehicleId ? { vehicleId } : {}) }).lean().exec()
      : []
  ]);

  const totals = {
    carburante: fuel.reduce((sum, item) => sum + Number(item.totalCost || 0), 0),
    manutenzione: interventions.reduce((sum, item) => sum + Number(item.costo || 0), 0),
    assicurazione: 0,
    tasse: 0,
    altro: 0
  };

  expenses.forEach((item) => {
    totals[item.category] = (totals[item.category] || 0) + Number(item.amount || 0);
  });

  const totalCost = Object.values(totals).reduce((sum, value) => sum + value, 0);
  const odometers = [
    ...fuel.map((item) => Number(item.odometer)),
    ...interventions.map((item) => Number(item.kilometri))
  ].filter((value) => Number.isFinite(value));

  const minKm = odometers.length ? Math.min(...odometers) : null;
  const maxKm = odometers.length ? Math.max(...odometers) : null;
  const distance = minKm != null && maxKm != null ? maxKm - minKm : 0;
  const costPerDistance = distance > 0 ? totalCost / distance : null;

  const liters = fuel.reduce((sum, item) => sum + Number(item.liters || 0), 0);
  const consumption = distance > 0 && liters > 0 ? (liters / distance) * 100 : null;

  return {
    totals: Object.fromEntries(Object.entries(totals).map(([key, value]) => [key, Math.round(value * 100) / 100])),
    totalCost: Math.round(totalCost * 100) / 100,
    distance,
    costPerDistance: costPerDistance == null ? null : Math.round(costPerDistance * 1000) / 1000,
    consumptionPer100: consumption == null ? null : Math.round(consumption * 100) / 100,
    sufficientDistanceData: distance > 0
  };
}

module.exports = {
  validateFuelPayload,
  validateExpensePayload,
  listFuel,
  createFuel,
  listExpenses,
  createExpense,
  calculateTco
};
