'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const Attachment = require('../models/Attachment');
const { isDBConnected } = require('../config/database');
const { ownerFilter } = require('./vehicleService');
const { validateUploadedFile } = require('../utils/fileType');
const { parseCalendarDate } = require('../utils/dates');

const UPLOAD_ROOT = path.join(__dirname, '..', 'uploads');

function ensureUploadRoot() {
  fs.mkdirSync(UPLOAD_ROOT, { recursive: true });
}

async function listAttachments({ ownerId, vehicleId, interventionId }) {
  if (!isDBConnected()) return [];
  const query = { ...ownerFilter(ownerId) };
  if (vehicleId) query.vehicleId = vehicleId;
  if (interventionId) query.interventionId = interventionId;
  return Attachment.find(query).sort({ createdAt: -1 }).lean().exec();
}

async function saveAttachment({ file, ownerId, vehicleId, interventionId, kind, documentDate }) {
  const validation = validateUploadedFile(file);
  if (!validation.ok) return { ok: false, error: validation.error };

  ensureUploadRoot();
  const storedName = `${crypto.randomBytes(16).toString('hex')}${validation.extension}`;
  fs.writeFileSync(path.join(UPLOAD_ROOT, storedName), file.buffer);

  const attachment = await Attachment.create({
    ownerId: ownerId || null,
    vehicleId: vehicleId || null,
    interventionId: interventionId || null,
    originalName: String(file.originalname || 'documento').slice(0, 180),
    storedName,
    mimeType: validation.mimeType,
    size: file.size,
    kind: ['ricevuta', 'documento', 'altro'].includes(kind) ? kind : 'documento',
    documentDate: documentDate ? parseCalendarDate(documentDate) : null
  });

  return { ok: true, attachment };
}

async function getAttachment(id, ownerId) {
  if (!isDBConnected()) return null;
  return Attachment.findOne({ _id: id, ...ownerFilter(ownerId) }).lean().exec();
}

function resolveStoredPath(storedName) {
  const safeName = path.basename(storedName);
  return path.join(UPLOAD_ROOT, safeName);
}

async function deleteAttachment(id, ownerId) {
  const attachment = await getAttachment(id, ownerId);
  if (!attachment) return null;
  const filePath = resolveStoredPath(attachment.storedName);
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  await Attachment.deleteOne({ _id: attachment._id });
  return attachment;
}

async function deleteOwnerAttachments(ownerId) {
  const attachments = await listAttachments({ ownerId });
  for (const attachment of attachments) {
    await deleteAttachment(attachment._id, ownerId);
  }
}

module.exports = {
  UPLOAD_ROOT,
  listAttachments,
  saveAttachment,
  getAttachment,
  resolveStoredPath,
  deleteAttachment,
  deleteOwnerAttachments
};
