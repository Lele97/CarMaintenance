'use strict';

const User = require('../models/User');
const { hashPassword, verifyPassword, hashToken, createToken } = require('../utils/passwords');

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function validateCredentials(body = {}) {
  const errors = {};
  const email = normalizeEmail(body.email);
  const password = String(body.password || '');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Inserisci un indirizzo email valido';
  if (password.length < 8) errors.password = 'La password deve contenere almeno 8 caratteri';
  return { isValid: Object.keys(errors).length === 0, errors, data: { email, password, name: String(body.name || '').trim().slice(0, 80) } };
}

async function registerUser(body) {
  const { isValid, errors, data } = validateCredentials(body);
  if (!isValid) return { ok: false, errors };
  const existing = await User.findOne({ email: data.email }).lean().exec();
  if (existing) return { ok: false, errors: { email: 'Esiste già un account con questa email' } };
  const user = await User.create({
    email: data.email,
    name: data.name,
    passwordHash: hashPassword(data.password)
  });
  return { ok: true, user };
}

async function authenticate(email, password) {
  const user = await User.findOne({ email: normalizeEmail(email) }).exec();
  if (!user || !verifyPassword(password, user.passwordHash)) return null;
  return user;
}

async function startRecovery(email) {
  const user = await User.findOne({ email: normalizeEmail(email) }).exec();
  if (!user) return { ok: true };
  const token = createToken();
  user.recoveryTokenHash = hashToken(token);
  user.recoveryExpiresAt = new Date(Date.now() + 60 * 60 * 1000);
  await user.save();
  return { ok: true, token, email: user.email };
}

async function completeRecovery(email, token, password) {
  if (String(password || '').length < 8) {
    return { ok: false, errors: { password: 'La password deve contenere almeno 8 caratteri' } };
  }
  const user = await User.findOne({ email: normalizeEmail(email) }).exec();
  if (!user || !user.recoveryTokenHash || !user.recoveryExpiresAt || user.recoveryExpiresAt < new Date()) {
    return { ok: false, errors: { token: 'Il codice di recupero non è valido o è scaduto' } };
  }
  if (user.recoveryTokenHash !== hashToken(token)) {
    return { ok: false, errors: { token: 'Il codice di recupero non è valido o è scaduto' } };
  }
  user.passwordHash = hashPassword(password);
  user.recoveryTokenHash = null;
  user.recoveryExpiresAt = null;
  await user.save();
  return { ok: true, user };
}

module.exports = {
  validateCredentials,
  registerUser,
  authenticate,
  startRecovery,
  completeRecovery
};
