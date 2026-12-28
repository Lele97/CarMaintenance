'use strict';

const MaintenancePlan = require('../models/MaintenancePlan');
const Intervention = require('../models/Intervention');
const { isDBConnected } = require('../config/database');
const { ownerFilter } = require('./vehicleService');
const { addCalendarMonths, daysUntilDue } = require('../utils/dates');

function validatePlanPayload(body = {}) {
  const errors = {};
  const title = String(body.title || '').trim();
  if (!title) errors.title = 'Il titolo del piano è obbligatorio';

  const intervalMonths = body.intervalMonths === '' || body.intervalMonths == null ? null : Number(body.intervalMonths);
  const intervalKm = body.intervalKm === '' || body.intervalKm == null ? null : Number(body.intervalKm);
  if (intervalMonths == null && intervalKm == null) {
    errors.interval = 'Indica un intervallo di tempo, di chilometraggio o entrambi';
  }
  if (intervalMonths != null && (!Number.isFinite(intervalMonths) || intervalMonths < 1)) {
    errors.intervalMonths = 'L\'intervallo in mesi non è valido';
  }
  if (intervalKm != null && (!Number.isFinite(intervalKm) || intervalKm < 1)) {
    errors.intervalKm = 'L\'intervallo chilometrico non è valido';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    data: {
      title,
      category: String(body.category || 'Altro').trim(),
      intervalMonths,
      intervalKm,
      source: String(body.source || '').trim().slice(0, 200),
      active: body.active !== false && body.active !== 'false'
    }
  };
}

function computeNextDue(plan, currentKm = 0, now = new Date(), timeZone = 'UTC') {
  const nextDate = plan.intervalMonths && plan.lastServiceDate
    ? addCalendarMonths(plan.lastServiceDate, plan.intervalMonths)
    : null;
  const nextKm = plan.intervalKm != null && plan.lastServiceKm != null
    ? Number(plan.lastServiceKm) + Number(plan.intervalKm)
    : null;
  const daysRemaining = nextDate ? daysUntilDue(nextDate, now, timeZone) : null;
  const kmRemaining = nextKm == null ? null : nextKm - currentKm;
  const overdue = (daysRemaining != null && daysRemaining < 0) || (kmRemaining != null && kmRemaining < 0);
  const imminent = !overdue && (
    (daysRemaining != null && daysRemaining <= 30) ||
    (kmRemaining != null && kmRemaining <= 1000)
  );

  return {
    nextDate,
    nextKm,
    daysRemaining,
    kmRemaining,
    status: overdue ? 'scaduto' : (imminent ? 'imminente' : 'ok')
  };
}

async function listPlans(vehicleId, ownerId) {
  if (!isDBConnected()) return [];
  const query = { ...ownerFilter(ownerId) };
  if (vehicleId) query.vehicleId = vehicleId;
  return MaintenancePlan.find(query).sort({ title: 1 }).lean().exec();
}

async function createPlan(payload, ownerId) {
  return new MaintenancePlan({ ...payload, ownerId: ownerId || null }).save();
}

async function updatePlan(id, payload, ownerId) {
  return MaintenancePlan.findOneAndUpdate(
    { _id: id, ...ownerFilter(ownerId) },
    payload,
    { new: true, runValidators: true }
  ).lean().exec();
}

async function refreshPlanFromHistory(plan, ownerId) {
  const interventions = await Intervention.find({
    ...ownerFilter(ownerId),
    vehicleId: plan.vehicleId,
    categoria: plan.category
  }).sort({ date: -1 }).lean().exec();
  const latest = interventions[0];
  if (!latest) return plan;
  return updatePlan(plan._id, {
    lastServiceDate: latest.date,
    lastServiceKm: latest.kilometri
  }, ownerId);
}

module.exports = {
  validatePlanPayload,
  computeNextDue,
  listPlans,
  createPlan,
  updatePlan,
  refreshPlanFromHistory
};
