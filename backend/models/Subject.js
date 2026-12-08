const { Schema, model } = require('mongoose');

module.exports = model('Subject', new Schema({
  name: { type: String, required: true },
  code: String,
  teacher: { type: Schema.Types.ObjectId, ref: 'User' },
}));
