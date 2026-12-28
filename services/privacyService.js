'use strict';

const User = require('../models/User');
const Vehicle = require('../models/Vehicle');
const Intervention = require('../models/Intervention');
const FuelEntry = require('../models/FuelEntry');
const Expense = require('../models/Expense');
const MaintenancePlan = require('../models/MaintenancePlan');
const Deadline = require('../models/Deadline');
const NotificationPreference = require('../models/NotificationPreference');
const NotificationDelivery = require('../models/NotificationDelivery');
const UserPreference = require('../models/UserPreference');
const { listAttachments, deleteOwnerAttachments } = require('./attachmentService');

const DATA_INVENTORY = [
  { name: 'Account', purpose: 'Accesso e isolamento dei dati', fields: ['email', 'nome'] },
  { name: 'Veicoli', purpose: 'Identificare le automobili gestite', fields: ['nome', 'marca', 'modello', 'anno', 'mercato', 'VIN e targa solo con consenso'] },
  { name: 'Interventi', purpose: 'Storico manutenzioni', fields: ['data', 'categoria', 'descrizione', 'km', 'costo', 'note'] },
  { name: 'Rifornimenti e spese', purpose: 'Costo totale di possesso', fields: ['data', 'odometro', 'litri', 'prezzo', 'categoria'] },
  { name: 'Documenti', purpose: 'Ricevute allegate', fields: ['nome file', 'tipo', 'data'] },
  { name: 'Preferenze', purpose: 'Lingua, unità, notifiche', fields: ['lingua', 'valuta', 'fuso', 'consensi'] }
];

async function exportOwnerData(ownerId) {
  const [
    user,
    vehicles,
    interventions,
    fuel,
    expenses,
    plans,
    deadlines,
    attachments,
    notificationPreference,
    userPreference
  ] = await Promise.all([
    User.findById(ownerId).lean().exec(),
    Vehicle.find({ ownerId }).lean().exec(),
    Intervention.find({ ownerId }).lean().exec(),
    FuelEntry.find({ ownerId }).lean().exec(),
    Expense.find({ ownerId }).lean().exec(),
    MaintenancePlan.find({ ownerId }).lean().exec(),
    Deadline.find({ ownerId }).lean().exec(),
    listAttachments({ ownerId }),
    NotificationPreference.findOne({ ownerId }).lean().exec(),
    UserPreference.findOne({ ownerId }).lean().exec()
  ]);

  return {
    exportedAt: new Date().toISOString(),
    inventory: DATA_INVENTORY,
    account: user ? { email: user.email, name: user.name, consents: user.consents } : null,
    vehicles,
    interventions,
    fuel,
    expenses,
    plans,
    deadlines,
    attachments: attachments.map((item) => ({
      id: item._id,
      originalName: item.originalName,
      mimeType: item.mimeType,
      size: item.size,
      kind: item.kind,
      documentDate: item.documentDate
    })),
    notificationPreference,
    userPreference
  };
}

async function deleteOwnerAccount(ownerId) {
  await deleteOwnerAttachments(ownerId);
  await Promise.all([
    Vehicle.deleteMany({ ownerId }),
    Intervention.deleteMany({ ownerId }),
    FuelEntry.deleteMany({ ownerId }),
    Expense.deleteMany({ ownerId }),
    MaintenancePlan.deleteMany({ ownerId }),
    Deadline.deleteMany({ ownerId }),
    NotificationPreference.deleteMany({ ownerId }),
    NotificationDelivery.deleteMany({ ownerId }),
    UserPreference.deleteMany({ ownerId }),
    User.deleteOne({ _id: ownerId })
  ]);
}

module.exports = {
  DATA_INVENTORY,
  exportOwnerData,
  deleteOwnerAccount
};
