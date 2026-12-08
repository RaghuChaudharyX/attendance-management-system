const { Schema, model } = require('mongoose');

const challengeSchema = new Schema({
  session: { type: Schema.Types.ObjectId, ref: 'Session', required: true },
  student: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  fingers: { type: Number, min: 1, max: 5, required: true },  // server ne random chuna
  nonce: { type: String, required: true },
  used: { type: Boolean, default: false },
  expiresAt: { type: Date, required: true },
}, { timestamps: true });

// old challenges are deleted automatically after 5 minutes
challengeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 300 });
challengeSchema.index({ session: 1, student: 1 });

module.exports = model('Challenge', challengeSchema);
