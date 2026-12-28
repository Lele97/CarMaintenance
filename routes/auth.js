'use strict';

const express = require('express');
const router = express.Router();
const { registerUser, authenticate, startRecovery, completeRecovery } = require('../services/authService');
const { isAuthRequired } = require('../middleware/auth');

function renderAuth(res, view, extras = {}) {
  return res.render(view, {
    title: extras.title,
    errors: extras.errors || {},
    formData: extras.formData || {},
    notice: extras.notice || '',
    recoveryToken: extras.recoveryToken || ''
  });
}

router.get('/login', (req, res) => {
  if (!isAuthRequired()) return res.redirect('/');
  renderAuth(res, 'login', { title: 'Accedi - CarMaintenance' });
});

router.post('/login', async (req, res, next) => {
  try {
    const user = await authenticate(req.body.email, req.body.password);
    if (!user) {
      return res.status(401).render('login', {
        title: 'Accedi - CarMaintenance',
        errors: { general: 'Email o password non validi' },
        formData: { email: req.body.email }
      });
    }
    req.session.userId = String(user._id);
    req.session.email = user.email;
    req.session.name = user.name;
    const nextUrl = req.body.next || req.query.next || '/';
    res.redirect(302, nextUrl.startsWith('/') ? nextUrl : '/');
  } catch (error) {
    next(error);
  }
});

router.get('/register', (req, res) => {
  if (!isAuthRequired()) return res.redirect('/');
  renderAuth(res, 'register', { title: 'Crea account - CarMaintenance' });
});

router.post('/register', async (req, res, next) => {
  try {
    const result = await registerUser(req.body);
    if (!result.ok) {
      return res.status(400).render('register', {
        title: 'Crea account - CarMaintenance',
        errors: result.errors,
        formData: req.body
      });
    }
    req.session.userId = String(result.user._id);
    req.session.email = result.user.email;
    req.session.name = result.user.name;
    res.redirect(302, '/');
  } catch (error) {
    next(error);
  }
});

router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.redirect(302, '/auth/login');
  });
});

router.get('/recover', (req, res) => {
  renderAuth(res, 'recover', { title: 'Recupera accesso - CarMaintenance' });
});

router.post('/recover', async (req, res, next) => {
  try {
    const result = await startRecovery(req.body.email);
    const showToken = process.env.NODE_ENV !== 'production';
    renderAuth(res, 'recover', {
      title: 'Recupera accesso - CarMaintenance',
      notice: 'Se l\'account esiste, è stato generato un codice di recupero. Nessuna email viene inviata senza un provider configurato e il consenso.',
      recoveryToken: showToken ? result.token || '' : '',
      formData: { email: req.body.email }
    });
  } catch (error) {
    next(error);
  }
});

router.post('/recover/complete', async (req, res, next) => {
  try {
    const result = await completeRecovery(req.body.email, req.body.token, req.body.password);
    if (!result.ok) {
      return res.status(400).render('recover', {
        title: 'Recupera accesso - CarMaintenance',
        errors: result.errors,
        formData: req.body,
        notice: ''
      });
    }
    res.redirect(302, '/auth/login');
  } catch (error) {
    next(error);
  }
});

module.exports = router;
