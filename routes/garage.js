'use strict';

const express = require('express');
const multer = require('multer');
const router = express.Router();
const vehicleService = require('../services/vehicleService');
const fuelService = require('../services/fuelService');
const planService = require('../services/planService');
const deadlineService = require('../services/deadlineService');
const attachmentService = require('../services/attachmentService');
const privacyService = require('../services/privacyService');
const User = require('../models/User');
const UserPreference = require('../models/UserPreference');
const NotificationPreference = require('../models/NotificationPreference');
const { CATEGORIE_VALID } = require('../models/Intervention');
const getStorageMode = require('../utils/storageMode');
const { createTranslator } = require('../utils/i18n');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }
});

function ownerId(req) {
  return req.user ? req.user.id : null;
}

async function loadPreferences(req) {
  if (!req.user) {
    return { locale: 'it', distanceUnit: 'km', volumeUnit: 'L', currency: 'EUR', timeZone: 'Europe/Rome' };
  }
  const stored = await UserPreference.findOne({ ownerId: req.user.id }).lean().exec();
  return stored || { locale: 'it', distanceUnit: 'km', volumeUnit: 'L', currency: 'EUR', timeZone: 'Europe/Rome' };
}

router.get('/vehicles', async (req, res, next) => {
  try {
    await vehicleService.ensureDefaultVehicle(ownerId(req));
    const vehicles = await vehicleService.listVehicles(ownerId(req));
    res.render('vehicles', {
      title: 'Veicoli - CarMaintenance',
      vehicles,
      storageMode: getStorageMode(),
      errors: {},
      formData: {}
    });
  } catch (error) {
    next(error);
  }
});

router.post('/vehicles', async (req, res, next) => {
  try {
    const parsed = vehicleService.sanitizeVehicleInput(req.body);
    if (!parsed.isValid) {
      const vehicles = await vehicleService.listVehicles(ownerId(req));
      return res.status(400).render('vehicles', {
        title: 'Veicoli - CarMaintenance',
        vehicles,
        storageMode: getStorageMode(),
        errors: parsed.errors,
        formData: req.body
      });
    }
    if (parsed.data.vin || parsed.data.plate) {
      const user = req.user ? await User.findById(req.user.id) : null;
      if (parsed.data.vin && !(user && user.consents && user.consents.vin)) parsed.data.vin = '';
      if (parsed.data.plate && !(user && user.consents && user.consents.plate)) parsed.data.plate = '';
    }
    await vehicleService.createVehicle(parsed.data, ownerId(req));
    res.redirect(302, '/vehicles');
  } catch (error) {
    next(error);
  }
});

router.post('/vehicles/:id/delete', async (req, res, next) => {
  try {
    await vehicleService.deleteVehicle(req.params.id, ownerId(req));
    res.redirect(302, '/vehicles');
  } catch (error) {
    next(error);
  }
});

router.get('/fuel', async (req, res, next) => {
  try {
    const vehicle = await vehicleService.ensureDefaultVehicle(ownerId(req));
    const vehicles = await vehicleService.listVehicles(ownerId(req));
    const vehicleId = req.query.vehicleId || vehicle._id;
    const [fuel, expenses, tco] = await Promise.all([
      fuelService.listFuel(vehicleId, ownerId(req)),
      fuelService.listExpenses(vehicleId, ownerId(req)),
      fuelService.calculateTco({ vehicleId, ownerId: ownerId(req) })
    ]);
    res.render('fuel', {
      title: 'Rifornimenti e costi - CarMaintenance',
      vehicles,
      selectedVehicleId: String(vehicleId),
      fuel,
      expenses,
      tco,
      storageMode: getStorageMode(),
      errors: {}
    });
  } catch (error) {
    next(error);
  }
});

router.post('/fuel', async (req, res, next) => {
  try {
    const parsed = fuelService.validateFuelPayload(req.body);
    if (!parsed.isValid) return res.status(400).json({ error: 'Dati non validi', details: parsed.errors });
    const vehicle = await vehicleService.getVehicle(req.body.vehicleId, ownerId(req))
      || await vehicleService.ensureDefaultVehicle(ownerId(req));
    await fuelService.createFuel({
      ...parsed.data,
      vehicleId: vehicle._id,
      currency: vehicle.currency,
      volumeUnit: vehicle.volumeUnit,
      distanceUnit: vehicle.distanceUnit
    }, ownerId(req));
    res.redirect(302, `/fuel?vehicleId=${vehicle._id}`);
  } catch (error) {
    next(error);
  }
});

router.post('/expenses', async (req, res, next) => {
  try {
    const parsed = fuelService.validateExpensePayload(req.body);
    if (!parsed.isValid) return res.status(400).json({ error: 'Dati non validi', details: parsed.errors });
    const vehicle = await vehicleService.getVehicle(req.body.vehicleId, ownerId(req))
      || await vehicleService.ensureDefaultVehicle(ownerId(req));
    await fuelService.createExpense({
      ...parsed.data,
      vehicleId: vehicle._id,
      currency: vehicle.currency
    }, ownerId(req));
    res.redirect(302, `/fuel?vehicleId=${vehicle._id}`);
  } catch (error) {
    next(error);
  }
});

router.get('/plans', async (req, res, next) => {
  try {
    const vehicle = await vehicleService.ensureDefaultVehicle(ownerId(req));
    const vehicles = await vehicleService.listVehicles(ownerId(req));
    const vehicleId = req.query.vehicleId || vehicle._id;
    const plans = await planService.listPlans(vehicleId, ownerId(req));
    const prefs = await loadPreferences(req);
    res.render('plans', {
      title: 'Piani di manutenzione - CarMaintenance',
      vehicles,
      selectedVehicleId: String(vehicleId),
      plans: plans.map((plan) => ({ ...plan, due: planService.computeNextDue(plan, 0, new Date(), prefs.timeZone) })),
      categories: CATEGORIE_VALID,
      storageMode: getStorageMode()
    });
  } catch (error) {
    next(error);
  }
});

router.post('/plans', async (req, res, next) => {
  try {
    const parsed = planService.validatePlanPayload(req.body);
    if (!parsed.isValid) return res.status(400).json({ error: 'Dati non validi', details: parsed.errors });
    const vehicle = await vehicleService.getVehicle(req.body.vehicleId, ownerId(req))
      || await vehicleService.ensureDefaultVehicle(ownerId(req));
    const plan = await planService.createPlan({ ...parsed.data, vehicleId: vehicle._id }, ownerId(req));
    await planService.refreshPlanFromHistory(plan, ownerId(req));
    res.redirect(302, `/plans?vehicleId=${vehicle._id}`);
  } catch (error) {
    next(error);
  }
});

router.post('/plans/:id/toggle', async (req, res, next) => {
  try {
    const plans = await planService.listPlans(null, ownerId(req));
    const plan = plans.find((item) => String(item._id) === String(req.params.id));
    if (plan) await planService.updatePlan(plan._id, { active: !plan.active }, ownerId(req));
    res.redirect(302, '/plans');
  } catch (error) {
    next(error);
  }
});

router.get('/deadlines', async (req, res, next) => {
  try {
    const vehicle = await vehicleService.ensureDefaultVehicle(ownerId(req));
    const vehicles = await vehicleService.listVehicles(ownerId(req));
    const vehicleId = req.query.vehicleId || vehicle._id;
    const prefs = await loadPreferences(req);
    const deadlines = (await deadlineService.listDeadlines(vehicleId, ownerId(req)))
      .map((item) => deadlineService.evaluateDeadline(item, new Date(), prefs.timeZone));
    res.render('deadlines', {
      title: 'Scadenze locali - CarMaintenance',
      vehicles,
      selectedVehicleId: String(vehicleId),
      deadlines,
      italyLinks: deadlineService.OFFICIAL_LINKS.IT,
      storageMode: getStorageMode()
    });
  } catch (error) {
    next(error);
  }
});

router.post('/deadlines', async (req, res, next) => {
  try {
    const parsed = deadlineService.validateDeadlinePayload(req.body);
    if (!parsed.isValid) return res.status(400).json({ error: 'Dati non validi', details: parsed.errors });
    const vehicle = await vehicleService.getVehicle(req.body.vehicleId, ownerId(req))
      || await vehicleService.ensureDefaultVehicle(ownerId(req));
    await deadlineService.createDeadline({ ...parsed.data, vehicleId: vehicle._id }, ownerId(req));
    res.redirect(302, `/deadlines?vehicleId=${vehicle._id}`);
  } catch (error) {
    next(error);
  }
});

router.get('/documents', async (req, res, next) => {
  try {
    const vehicle = await vehicleService.ensureDefaultVehicle(ownerId(req));
    const attachments = await attachmentService.listAttachments({
      ownerId: ownerId(req),
      vehicleId: req.query.vehicleId || vehicle._id
    });
    const vehicles = await vehicleService.listVehicles(ownerId(req));
    res.render('documents', {
      title: 'Documenti - CarMaintenance',
      vehicles,
      selectedVehicleId: String(req.query.vehicleId || vehicle._id),
      attachments,
      storageMode: getStorageMode()
    });
  } catch (error) {
    next(error);
  }
});

router.post('/documents', upload.single('file'), async (req, res, next) => {
  try {
    const user = req.user ? await User.findById(req.user.id) : null;
    if (req.user && !(user && user.consents && user.consents.documents)) {
      return res.status(403).render('documents', {
        title: 'Documenti - CarMaintenance',
        vehicles: await vehicleService.listVehicles(ownerId(req)),
        selectedVehicleId: req.body.vehicleId,
        attachments: [],
        storageMode: getStorageMode(),
        error: 'Per allegare documenti è necessario il consenso nella pagina Privacy.'
      });
    }
    const result = await attachmentService.saveAttachment({
      file: req.file,
      ownerId: ownerId(req),
      vehicleId: req.body.vehicleId,
      interventionId: req.body.interventionId || null,
      kind: req.body.kind,
      documentDate: req.body.documentDate
    });
    if (!result.ok) return res.status(400).send(result.error);
    res.redirect(302, `/documents?vehicleId=${req.body.vehicleId || ''}`);
  } catch (error) {
    next(error);
  }
});

router.get('/documents/:id', async (req, res, next) => {
  try {
    const attachment = await attachmentService.getAttachment(req.params.id, ownerId(req));
    if (!attachment) return res.status(404).send('Documento non trovato');
    res.setHeader('Content-Type', attachment.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${attachment.originalName.replace(/"/g, '')}"`);
    res.setHeader('Cache-Control', 'private, no-store');
    res.sendFile(attachmentService.resolveStoredPath(attachment.storedName));
  } catch (error) {
    next(error);
  }
});

router.post('/documents/:id/delete', async (req, res, next) => {
  try {
    await attachmentService.deleteAttachment(req.params.id, ownerId(req));
    res.redirect(302, '/documents');
  } catch (error) {
    next(error);
  }
});

router.get('/settings', async (req, res, next) => {
  try {
    const prefs = await loadPreferences(req);
    const notifications = req.user
      ? await NotificationPreference.findOne({ ownerId: req.user.id }).lean().exec()
      : null;
    const t = createTranslator(prefs.locale);
    res.render('settings', {
      title: 'Impostazioni - CarMaintenance',
      prefs,
      notifications: notifications || {
        enabled: false,
        channel: 'in-app',
        leadDays: 14,
        quietHoursStart: '22:00',
        quietHoursEnd: '07:00',
        timeZone: prefs.timeZone
      },
      t,
      storageMode: getStorageMode()
    });
  } catch (error) {
    next(error);
  }
});

router.post('/settings', async (req, res, next) => {
  try {
    if (!req.user) return res.redirect(302, '/settings');
    await UserPreference.findOneAndUpdate(
      { ownerId: req.user.id },
      {
        ownerId: req.user.id,
        locale: req.body.locale === 'en' ? 'en' : 'it',
        distanceUnit: req.body.distanceUnit === 'mi' ? 'mi' : 'km',
        volumeUnit: req.body.volumeUnit === 'gal' ? 'gal' : 'L',
        currency: String(req.body.currency || 'EUR').toUpperCase().slice(0, 3),
        timeZone: String(req.body.timeZone || 'Europe/Rome')
      },
      { upsert: true, new: true }
    );
    await NotificationPreference.findOneAndUpdate(
      { ownerId: req.user.id },
      {
        ownerId: req.user.id,
        enabled: req.body.notificationsEnabled === 'on',
        channel: req.body.channel === 'email' ? 'email' : 'in-app',
        leadDays: Number(req.body.leadDays || 14),
        quietHoursStart: req.body.quietHoursStart || '22:00',
        quietHoursEnd: req.body.quietHoursEnd || '07:00',
        timeZone: req.body.timeZone || 'Europe/Rome',
        consentedAt: req.body.notificationsEnabled === 'on' ? new Date() : null
      },
      { upsert: true, new: true }
    );
    res.redirect(302, '/settings');
  } catch (error) {
    next(error);
  }
});

router.post('/privacy/consents', async (req, res, next) => {
  try {
    if (!req.user) return res.redirect(302, '/privacy');
    await User.findByIdAndUpdate(req.user.id, {
      consents: {
        notifications: req.body.notifications === 'on',
        vin: req.body.vin === 'on',
        plate: req.body.plate === 'on',
        documents: req.body.documents === 'on'
      }
    });
    res.redirect(302, '/privacy');
  } catch (error) {
    next(error);
  }
});

router.get('/account/export', async (req, res, next) => {
  try {
    if (!req.user) return res.status(401).json({ error: 'Autenticazione richiesta' });
    const payload = await privacyService.exportOwnerData(req.user.id);
    res.setHeader('Content-Disposition', 'attachment; filename="carmaintenance-account-export.json"');
    res.json(payload);
  } catch (error) {
    next(error);
  }
});

router.post('/account/delete', async (req, res, next) => {
  try {
    if (!req.user) return res.redirect(302, '/auth/login');
    await privacyService.deleteOwnerAccount(req.user.id);
    req.session.destroy(() => res.redirect(302, '/auth/register'));
  } catch (error) {
    next(error);
  }
});

router.get('/api/vehicles', async (req, res, next) => {
  try {
    await vehicleService.ensureDefaultVehicle(ownerId(req));
    const vehicles = await vehicleService.listVehicles(ownerId(req));
    res.json(vehicles.map((vehicle) => ({
      id: vehicle._id,
      name: vehicle.name,
      brand: vehicle.brand,
      model: vehicle.model,
      year: vehicle.year,
      market: vehicle.market,
      distanceUnit: vehicle.distanceUnit,
      volumeUnit: vehicle.volumeUnit,
      currency: vehicle.currency,
      hasVin: Boolean(vehicle.vin),
      hasPlate: Boolean(vehicle.plate)
    })));
  } catch (error) {
    next(error);
  }
});

module.exports = router;
