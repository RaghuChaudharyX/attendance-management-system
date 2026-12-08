const { Schema, model } = require('mongoose');

const userSchema = new Schema({
  name: { type: String, required: true },
  rollNo: { type: String, unique: true, sparse: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['student', 'teacher', 'admin'], default: 'student' },
  batch: String,                                            // e.g. "BCA-4"
  deviceId: { type: String, unique: true, sparse: true },   // one device = one student
  faceDescriptors: { type: [[Number]], default: undefined }, // 3-8 samples x 128 numbers
}, { timestamps: true });

module.exports = model('User', userSchema);
