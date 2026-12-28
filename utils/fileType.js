'use strict';

const ALLOWED_TYPES = {
  'application/pdf': { extension: '.pdf', kind: 'pdf' },
  'image/jpeg': { extension: '.jpg', kind: 'jpeg' },
  'image/png': { extension: '.png', kind: 'png' },
  'image/webp': { extension: '.webp', kind: 'webp' }
};

const MAX_FILE_SIZE = 5 * 1024 * 1024;

function detectFileType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;
  if (buffer.slice(0, 4).toString() === '%PDF') return 'application/pdf';
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) return 'image/png';
  if (buffer.slice(0, 4).toString() === 'RIFF' && buffer.slice(8, 12).toString() === 'WEBP') return 'image/webp';
  return null;
}

function validateUploadedFile(file) {
  if (!file || !file.buffer) {
    return { ok: false, error: 'Nessun file ricevuto' };
  }
  if (file.size > MAX_FILE_SIZE) {
    return { ok: false, error: 'Il file supera il limite di 5 MB' };
  }
  const detected = detectFileType(file.buffer);
  if (!detected || !ALLOWED_TYPES[detected]) {
    return { ok: false, error: 'Formato non consentito. Usa PDF, JPEG, PNG o WEBP' };
  }
  return { ok: true, mimeType: detected, ...ALLOWED_TYPES[detected] };
}

module.exports = {
  ALLOWED_TYPES,
  MAX_FILE_SIZE,
  detectFileType,
  validateUploadedFile
};
