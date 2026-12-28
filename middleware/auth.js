'use strict';

const getStorageMode = require('../utils/storageMode');

function isAuthRequired() {
  if (process.env.AUTH_REQUIRED === 'false') return false;
  if (process.env.AUTH_REQUIRED === 'true') return true;
  if (process.env.NODE_ENV === 'test') return false;
  return getStorageMode() === 'mongodb';
}

function attachUser(req, res, next) {
  req.user = req.session && req.session.userId
    ? { id: req.session.userId, email: req.session.email, name: req.session.name }
    : null;
  res.locals.currentUser = req.user;
  res.locals.authRequired = isAuthRequired();
  next();
}

function requireAuth(req, res, next) {
  if (!isAuthRequired()) return next();
  if (req.user) return next();

  if (req.accepts('html') && !req.xhr && !(req.headers.accept || '').includes('application/json')) {
    return res.redirect(302, `/auth/login?next=${encodeURIComponent(req.originalUrl || '/')}`);
  }
  return res.status(401).json({ error: 'Autenticazione richiesta' });
}

module.exports = {
  isAuthRequired,
  attachUser,
  requireAuth
};
