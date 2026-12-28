'use strict';

const { expect } = require('chai');
const { daysUntilDue, addCalendarMonths, isWithinQuietHours } = require('../utils/dates');
const { formatCurrency, parseDecimal } = require('../utils/format');
const { translate } = require('../utils/i18n');
const { sanitizeVehicleInput } = require('../services/vehicleService');
const { validateFuelPayload, calculateTco } = require('../services/fuelService');
const { computeNextDue, validatePlanPayload } = require('../services/planService');
const { evaluateDeadline, validateDeadlinePayload } = require('../services/deadlineService');
const { collectDueNotifications, deliverNotification } = require('../services/notificationService');
const { detectFileType, validateUploadedFile } = require('../utils/fileType');
const { hashPassword, verifyPassword } = require('../utils/passwords');

describe('domain rules for open product issues', function () {
  it('migrates vehicle cards with optional identifiers kept out of the public shape', function () {
    const parsed = sanitizeVehicleInput({
      name: 'Golf',
      brand: 'Volkswagen',
      model: 'Golf 7',
      year: '2016',
      market: 'it',
      vin: 'WVWZZZ1JZXW000001',
      plate: 'AB123CD'
    });
    expect(parsed.isValid).to.equal(true);
    expect(parsed.data.market).to.equal('IT');
    expect(parsed.data.vin).to.equal('WVWZZZ1JZXW000001');
  });

  it('keeps fuel amounts numeric and computes TCO only with enough distance', async function () {
    const parsed = validateFuelPayload({
      date: '2026-01-10',
      odometer: '105000',
      liters: '40,5',
      pricePerLiter: '1,799'
    });
    expect(parsed.isValid).to.equal(true);
    expect(parsed.data.liters).to.equal(40.5);
    expect(parseDecimal('1.234,56')).to.equal(1234.56);

    const empty = await calculateTco({ vehicleId: null, ownerId: null });
    expect(empty).to.have.property('sufficientDistanceData');
  });

  it('computes maintenance plan reminders without treating them as diagnoses', function () {
    const parsed = validatePlanPayload({
      title: 'Tagliando',
      intervalMonths: 12,
      intervalKm: 15000,
      source: 'Manuale costruttore'
    });
    expect(parsed.isValid).to.equal(true);
    const due = computeNextDue({
      intervalMonths: 12,
      intervalKm: 15000,
      lastServiceDate: new Date('2025-01-15T00:00:00.000Z'),
      lastServiceKm: 90000
    }, 104500, new Date('2026-01-01T00:00:00.000Z'), 'UTC');
    expect(due.nextKm).to.equal(105000);
    expect(due.status).to.equal('imminente');
  });

  it('evaluates local deadlines across time zones, year changes and boundary dates', function () {
    const deadline = validateDeadlinePayload({
      title: 'Revisione',
      dueDate: '2026-01-01',
      country: 'IT',
      reminderDays: 10,
      officialUrl: 'https://www.ilportaledellautomobilista.it/'
    });
    expect(deadline.isValid).to.equal(true);

    const beforeYearChange = evaluateDeadline(
      { dueDate: new Date('2026-01-01T00:00:00.000Z'), reminderDays: 10 },
      new Date('2025-12-31T23:30:00.000Z'),
      'Pacific/Auckland'
    );
    expect(beforeYearChange.daysRemaining).to.equal(0);

    const afterDue = evaluateDeadline(
      { dueDate: new Date('2026-01-01T00:00:00.000Z'), reminderDays: 10 },
      new Date('2026-01-02T10:00:00.000Z'),
      'America/Los_Angeles'
    );
    expect(afterDue.status).to.equal('scaduto');
    expect(daysUntilDue('2026-03-01', new Date('2026-02-28T12:00:00.000Z'), 'UTC')).to.equal(1);
    expect(addCalendarMonths(new Date('2024-01-31T00:00:00.000Z'), 1).toISOString().slice(0, 10)).to.equal('2024-02-29');
  });

  it('sends notifications only with consent and outside quiet hours', async function () {
    const now = new Date('2026-06-01T10:00:00.000Z');
    const deadlines = [{ id: 'd1', title: 'Bollo', dueDate: '2026-06-10' }];
    expect(collectDueNotifications({
      preferences: { enabled: true, consentedAt: null, leadDays: 14, timeZone: 'UTC' },
      deadlines,
      now
    })).to.deep.equal([]);

    const due = collectDueNotifications({
      preferences: {
        ownerId: 'u1',
        enabled: true,
        consentedAt: now,
        leadDays: 14,
        channel: 'in-app',
        quietHoursStart: '22:00',
        quietHoursEnd: '07:00',
        timeZone: 'UTC'
      },
      deadlines,
      now
    });
    expect(due).to.have.length(1);

    const quiet = collectDueNotifications({
      preferences: {
        ownerId: 'u1',
        enabled: true,
        consentedAt: now,
        leadDays: 14,
        quietHoursStart: '09:00',
        quietHoursEnd: '11:00',
        timeZone: 'UTC'
      },
      deadlines,
      now
    });
    expect(quiet).to.deep.equal([]);
    expect(isWithinQuietHours(now, 'UTC', '09:00', '11:00')).to.equal(true);

    const again = collectDueNotifications({
      preferences: {
        ownerId: 'u1',
        enabled: true,
        consentedAt: now,
        leadDays: 14,
        timeZone: 'UTC'
      },
      deadlines,
      now,
      deliveries: [{ idempotencyKey: due[0].idempotencyKey, status: 'sent' }]
    });
    expect(again).to.deep.equal([]);

    let calls = 0;
    const result = await deliverNotification(due[0], {
      async send() {
        calls += 1;
        if (calls < 2) throw new Error('provider down');
      }
    });
    expect(result.status).to.equal('sent');
    expect(result.attempts).to.equal(2);
  });

  it('validates attachment magic bytes and rejects oversized files', function () {
    const pdf = Buffer.from('%PDF-1.4 test file content');
    expect(detectFileType(pdf)).to.equal('application/pdf');
    expect(validateUploadedFile({ buffer: pdf, size: pdf.length }).ok).to.equal(true);
    expect(validateUploadedFile({ buffer: Buffer.from('not-a-file!!!!'), size: 14 }).ok).to.equal(false);
    expect(validateUploadedFile({ buffer: pdf, size: 6 * 1024 * 1024 }).ok).to.equal(false);
  });

  it('formats currency with locale preferences and keeps a second language catalog', function () {
    expect(formatCurrency(12.5, { locale: 'it', currency: 'EUR' })).to.include('12,50');
    expect(formatCurrency(12.5, { locale: 'en', currency: 'EUR' })).to.match(/12\.50/);
    expect(translate('en', 'vehicles')).to.equal('Vehicles');
    expect(translate('it', 'vehicles')).to.equal('Veicoli');
  });

  it('hashes passwords without storing the original secret', function () {
    const stored = hashPassword('Password123!');
    expect(stored).to.not.equal('Password123!');
    expect(verifyPassword('Password123!', stored)).to.equal(true);
    expect(verifyPassword('wrong-password', stored)).to.equal(false);
  });
});
