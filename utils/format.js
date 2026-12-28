'use strict';

const DEFAULTS = {
  locale: 'it',
  distanceUnit: 'km',
  volumeUnit: 'L',
  currency: 'EUR',
  timeZone: 'Europe/Rome'
};

function resolvePreferences(preferences = {}) {
  return { ...DEFAULTS, ...preferences };
}

function localeTag(locale) {
  return locale === 'en' ? 'en-GB' : 'it-IT';
}

function formatCurrency(amount, preferences = {}) {
  const prefs = resolvePreferences(preferences);
  return Number(amount || 0).toLocaleString(localeTag(prefs.locale), {
    style: 'currency',
    currency: prefs.currency || 'EUR'
  });
}

function formatDistance(value, preferences = {}) {
  const prefs = resolvePreferences(preferences);
  const number = Number(value || 0);
  const unit = prefs.distanceUnit === 'mi' ? 'mi' : 'km';
  return `${number.toLocaleString(localeTag(prefs.locale))} ${unit}`;
}

function formatVolume(value, preferences = {}) {
  const prefs = resolvePreferences(preferences);
  const unit = prefs.volumeUnit === 'gal' ? 'gal' : 'L';
  return `${Number(value || 0).toLocaleString(localeTag(prefs.locale))} ${unit}`;
}

function formatDate(value, preferences = {}) {
  const prefs = resolvePreferences(preferences);
  if (!value) return '-';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 10);
  return date.toLocaleDateString(localeTag(prefs.locale), {
    timeZone: prefs.timeZone || 'UTC',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
}

function parseDecimal(value) {
  if (typeof value === 'number') return value;
  const raw = String(value || '').trim();
  if (!raw) return NaN;
  if (raw.includes(',') && raw.includes('.')) {
    return Number(raw.replace(/\./g, '').replace(',', '.'));
  }
  return Number(raw.replace(',', '.'));
}

module.exports = {
  DEFAULTS,
  resolvePreferences,
  formatCurrency,
  formatDistance,
  formatVolume,
  formatDate,
  parseDecimal
};
