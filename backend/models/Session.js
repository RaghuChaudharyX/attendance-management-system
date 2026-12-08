const { Schema, model } = require('mongoose');

const sessionSchema = new Schema({
  timetable: { type: Schema.Types.ObjectId, ref: 'Timetable' }, // empty for extra lectures
  subject: { type: Schema.Types.ObjectId, ref: 'Subject', required: true },
  teacher: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  batch: { type: String, required: true },
  date: { type: String, required: true },                       // "YYYY-MM-DD" (IST)
  startedAt: { type: Date, required: true },
  expiresAt: { type: Date, required: true },
  status: { type: String, enum: ['active', 'closed', 'cancelled'], default: 'active' },
  type: { type: String },
  room: String,
  startedBy: { type: String, enum: ['auto', 'manual'], required: true },
}, { timestamps: true });

// only one session per timetable slot per day
sessionSchema.index(
  { timetable: 1, date: 1 },
  { unique: true, partialFilterExpression: { timetable: { $type: 'objectId' } } }
);

module.exports = model('Session', sessionSchema);
