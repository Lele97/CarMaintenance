'use strict';

const mongoose = require('mongoose');
const { Schema } = mongoose;

const EXPENSE_CATEGORIES = ['carburante', 'manutenzione', 'assicurazione', 'tasse', 'altro'];

const ExpenseSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    vehicleId: { type: Schema.Types.ObjectId, ref: 'Vehicle', required: true, index: true },
    date: { type: Date, required: true },
    category: { type: String, enum: EXPENSE_CATEGORIES, required: true },
    amount: { type: Number, required: true, min: 0, max: 1000000 },
    currency: { type: String, default: 'EUR', uppercase: true, maxlength: 3 },
    recurring: { type: Boolean, default: false },
    note: { type: String, trim: true, maxlength: 500, default: '' }
  },
  { timestamps: true }
);

const Expense = mongoose.models.Expense || mongoose.model('Expense', ExpenseSchema);

module.exports = Expense;
module.exports.EXPENSE_CATEGORIES = EXPENSE_CATEGORIES;
