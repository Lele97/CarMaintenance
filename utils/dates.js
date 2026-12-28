'use strict';

function parseCalendarDate(value) {
  const raw = String(value).trim();
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(raw);
  const parsed = new Date(dateOnly ? `${raw}T00:00:00.000Z` : raw);

  if (Number.isNaN(parsed.getTime())) return null;
  if (dateOnly && parsed.toISOString().slice(0, 10) !== raw) return null;
  return parsed;
}

function calendarDateInZone(date, timeZone = 'UTC') {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(date);

  const lookup = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${lookup.year}-${lookup.month}-${lookup.day}`;
}

function daysBetweenCalendarDates(fromDate, toDate) {
  const start = Date.UTC(
    Number(fromDate.slice(0, 4)),
    Number(fromDate.slice(5, 7)) - 1,
    Number(fromDate.slice(8, 10))
  );
  const end = Date.UTC(
    Number(toDate.slice(0, 4)),
    Number(toDate.slice(5, 7)) - 1,
    Number(toDate.slice(8, 10))
  );
  return Math.round((end - start) / 86400000);
}

function daysUntilDue(dueDate, now = new Date(), timeZone = 'UTC') {
  const due = dueDate instanceof Date ? dueDate : parseCalendarDate(dueDate);
  if (!due) return null;
  const today = calendarDateInZone(now, timeZone);
  const dueDay = due.toISOString().slice(0, 10);
  return daysBetweenCalendarDates(today, dueDay);
}

function addCalendarMonths(date, months) {
  const source = date instanceof Date ? date : parseCalendarDate(date);
  if (!source) return null;
  const year = source.getUTCFullYear();
  const month = source.getUTCMonth() + Number(months);
  const day = source.getUTCDate();
  const result = new Date(Date.UTC(year, month, 1));
  const lastDay = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate();
  result.setUTCDate(Math.min(day, lastDay));
  return result;
}

function isWithinQuietHours(now, timeZone, start = '22:00', end = '07:00') {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(now);
  const lookup = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const current = `${lookup.hour}:${lookup.minute}`;

  if (start === end) return false;
  if (start < end) return current >= start && current < end;
  return current >= start || current < end;
}

module.exports = {
  parseCalendarDate,
  calendarDateInZone,
  daysBetweenCalendarDates,
  daysUntilDue,
  addCalendarMonths,
  isWithinQuietHours
};
