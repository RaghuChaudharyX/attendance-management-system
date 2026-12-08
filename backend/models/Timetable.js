const { Schema, model } = require('mongoose');

module.exports = model('Timetable', new Schema({
  subject: { type: Schema.Types.ObjectId, ref: 'Subject', required: true },
  teacher: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  batch: { type: String, required: true },
  day: { type: Number, min: 0, max: 6, required: true }, // 0=Sun ... 6=Sat
  startTime: { type: String, required: true },           // "09:30"
  endTime: { type: String, required: true },             // "10:20"
  type: { type: String },                                // Lecture / Tutorial / Lab / Project / Mentoring
  room: String,
}));
