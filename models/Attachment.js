'use strict';

const mongoose = require('mongoose');
const { Schema } = mongoose;

const AttachmentSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    vehicleId: { type: Schema.Types.ObjectId, ref: 'Vehicle', default: null, index: true },
    interventionId: { type: Schema.Types.ObjectId, ref: 'Intervention', default: null, index: true },
    originalName: { type: String, required: true, maxlength: 180 },
    storedName: { type: String, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    kind: { type: String, enum: ['ricevuta', 'documento', 'altro'], default: 'documento' },
    documentDate: { type: Date, default: null }
  },
  { timestamps: true }
);

const Attachment = mongoose.models.Attachment || mongoose.model('Attachment', AttachmentSchema);

module.exports = Attachment;
