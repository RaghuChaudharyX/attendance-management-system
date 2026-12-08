const { Schema, model } = require('mongoose');

const attendanceSchema = new Schema({
  session: { type: Schema.Types.ObjectId, ref: 'Session', required: true },
  student: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  status: { type: String, enum: ['present', 'absent'], required: true },
  method: { type: String, enum: ['self', 'manual', 'system'], required: true },
  reason: String,                                   // required for manual changes
  faceDistance: Number,                             // face match distance for self-marked attendance
  markedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  markedAt: { type: Date, default: Date.now },
  log: [{                                           // audit trail of manual changes
    by: { type: Schema.Types.ObjectId, ref: 'User' },
    from: String, to: String, reason: String, at: Date,
  }],
}, { timestamps: true });

attendanceSchema.index({ session: 1, student: 1 }, { unique: true });

module.exports = model('Attendance', attendanceSchema);
