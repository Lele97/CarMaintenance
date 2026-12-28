'use strict';

const Deadline = require('../models/Deadline');
const { isDBConnected } = require('../config/database');
const { ownerFilter } = require('./vehicleService');
const { parseCalendarDate, daysUntilDue } = require('../utils/dates');

const OFFICIAL_LINKS = {
  IT: [
    { label: 'Portale dell\'Automobilista', url: 'https://www.ilportaledellautomobilista.it/' },
    { label: 'Ministero delle Infrastrutture e dei Trasporti', url: 'https://www.mit.gov.it/' }
  ]
};

function validateDeadlinePayload(body = {}) {
  const errors = {};
  const title = String(body.title || '').trim();
  if (!title) errors.title = 'Il titolo della scadenza è obbligatorio';
  const dueDate = parseCalendarDate(body.dueDate);
  if (!dueDate) errors.dueDate = 'La data di scadenza non è valida';
  const reminderDays = body.reminderDays === '' || body.reminderDays == null ? 30 : Number(body.reminderDays);
  if (!Number.isFinite(reminderDays) || reminderDays < 0 || reminderDays > 365) {
    errors.reminderDays = 'I giorni di preavviso devono essere tra 0 e 365';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    data: {
      title,
      dueDate,
      country: String(body.country || '').trim().toUpperCase().slice(0, 8),
      region: String(body.region || '').trim().slice(0, 80),
      reminderDays,
      officialSource: String(body.officialSource || '').trim().slice(0, 200),
      officialUrl: String(body.officialUrl || '').trim().slice(0, 300),
      notes: String(body.notes || '').trim().slice(0, 500)
    }
  };
}

function evaluateDeadline(deadline, now = new Date(), timeZone = 'UTC') {
  const daysRemaining = daysUntilDue(deadline.dueDate, now, timeZone);
  const reminderDays = Number(deadline.reminderDays || 0);
  let status = 'ok';
  if (daysRemaining < 0) status = 'scaduto';
  else if (daysRemaining <= reminderDays) status = 'imminente';
  return { ...deadline, daysRemaining, status };
}

async function listDeadlines(vehicleId, ownerId) {
  if (!isDBConnected()) return [];
  const query = { ...ownerFilter(ownerId) };
  if (vehicleId) query.vehicleId = vehicleId;
  return Deadline.find(query).sort({ dueDate: 1 }).lean().exec();
}

async function createDeadline(payload, ownerId) {
  return new Deadline({ ...payload, ownerId: ownerId || null }).save();
}

module.exports = {
  OFFICIAL_LINKS,
  validateDeadlinePayload,
  evaluateDeadline,
  listDeadlines,
  createDeadline
};
