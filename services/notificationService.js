'use strict';

const { daysUntilDue, isWithinQuietHours } = require('../utils/dates');

function buildIdempotencyKey({ ownerId, deadlineId, dueDate, leadDays }) {
  return [ownerId || 'local', deadlineId, new Date(dueDate).toISOString().slice(0, 10), leadDays].join(':');
}

function collectDueNotifications({ preferences, deadlines, now = new Date(), deliveries = [] }) {
  if (!preferences || !preferences.enabled || !preferences.consentedAt) {
    return [];
  }

  const timeZone = preferences.timeZone || 'UTC';
  if (isWithinQuietHours(now, timeZone, preferences.quietHoursStart, preferences.quietHoursEnd)) {
    return [];
  }

  const sent = new Set(deliveries.filter((item) => item.status === 'sent').map((item) => item.idempotencyKey));
  const leadDays = Number(preferences.leadDays || 0);

  return (deadlines || [])
    .map((deadline) => {
      const daysRemaining = daysUntilDue(deadline.dueDate, now, timeZone);
      const key = buildIdempotencyKey({
        ownerId: preferences.ownerId,
        deadlineId: deadline._id || deadline.id,
        dueDate: deadline.dueDate,
        leadDays
      });
      return { deadline, daysRemaining, key };
    })
    .filter((item) => item.daysRemaining != null && item.daysRemaining <= leadDays && item.daysRemaining >= 0)
    .filter((item) => !sent.has(item.key))
    .map((item) => ({
      idempotencyKey: item.key,
      channel: preferences.channel || 'in-app',
      subject: `Scadenza: ${item.deadline.title}`,
      daysRemaining: item.daysRemaining,
      scheduledFor: now
    }));
}

async function deliverNotification(notification, provider) {
  let attempts = 0;
  let lastError = '';
  while (attempts < 3) {
    attempts += 1;
    try {
      await provider.send(notification);
      return { status: 'sent', attempts, lastError: '' };
    } catch (error) {
      lastError = error.message || 'provider_error';
    }
  }
  return { status: 'failed', attempts, lastError };
}

module.exports = {
  buildIdempotencyKey,
  collectDueNotifications,
  deliverNotification
};
