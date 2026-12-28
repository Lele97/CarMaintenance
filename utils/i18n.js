'use strict';

const it = require('../locales/it.json');
const en = require('../locales/en.json');

const catalogs = { it, en };

function translate(locale, key) {
  const catalog = catalogs[locale] || catalogs.it;
  return catalog[key] || catalogs.it[key] || key;
}

function createTranslator(locale = 'it') {
  return (key) => translate(locale, key);
}

module.exports = {
  catalogs,
  translate,
  createTranslator
};
