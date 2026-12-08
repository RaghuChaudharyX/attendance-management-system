const router = require('express').Router();
const Session = require('../models/Session');
const Attendance = require('../models/Attendance');
const User = require('../models/User');
const { auth, role } = require('../middleware/auth');
const { valid, minDistance } = require('../utils/face');
const Challenge = require('../models/Challenge');
const mongoose = require('mongoose');
const { sessionError } = require('../services/checks');
const { ipAllowed, NETWORK_MSG } = require('../utils/network');
const { verifyDevice, bindDevice } = require('../utils/device');

const MIN_MS = 2500; // an answer is valid only this long after the challenge was issued (stops bots/replays)

const THRESHOLD = () => Number(process.env.FACE_THRESHOLD || 0.5); // lower = stricter

// STUDENT: mark attendance
// checks: session -> network -> device -> challenge (random finger + blink) -> face match
router.post('/mark', auth, role('student'), async (req, res) => {
  const { sessionId, challengeId, nonce, fingerCount, blinked, descriptor } = req.body;
  const session = await Session.findById(sessionId);
  const se = sessionError(session, req.user);
  if (se) return res.status(se.code).json({ error: se.error });

  if (!ipAllowed(req)) return res.status(403).json({ error: NETWORK_MSG });

  const user = await User.findById(req.user.id).select('faceDescriptors deviceId');
  if (!user.faceDescriptors?.length) return res.status(400).json({ error: 'Enroll your face first' });
  const deviceId = req.headers['x-device-id'];
  const de = await verifyDevice(user, deviceId);
  if (de) return res.status(403).json({ error: de });

  // a challenge can be used only once (atomic), so replays do not work
  if (!mongoose.isValidObjectId(challengeId) || typeof nonce !== 'string')
    return res.status(400).json({ error: 'Challenge not found' });
  const ch = await Challenge.findOneAndUpdate(
    { _id: challengeId, nonce, student: user._id, session: session._id, used: false, expiresAt: { $gt: new Date() } },
    { used: true }
  );
  if (!ch) return res.status(400).json({ error: 'Challenge expired or invalid. Please start again' });
  if (Date.now() - ch.createdAt.getTime() < MIN_MS) return res.status(403).json({ error: 'Too fast. Please try again' });
  if (blinked !== true || Number(fingerCount) !== ch.fingers)
    return res.status(403).json({ error: 'Liveness check failed. Please try again' });

  if (!valid(descriptor)) return res.status(400).json({ error: 'Face data not received' });
  const distance = minDistance(descriptor, user.faceDescriptors);
  console.log(`[face] student ${req.user.id} distance=${distance.toFixed(3)} threshold=${THRESHOLD()}`);
  if (distance > THRESHOLD()) return res.status(403).json({ error: 'Face did not match. Please try again' });

  try {
    const rec = await Attendance.create({
      session: session._id, student: req.user.id, status: 'present', method: 'self',
      markedBy: req.user.id, faceDistance: distance,
    });
    const be = await bindDevice(user._id, deviceId); // students enrolled earlier get their device bound on their first successful mark
    if (be) console.warn('[device bind]', be);
    res.status(201).json(rec);
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ error: 'Attendance is already marked' });
    throw e;
  }
});

// TEACHER: manual override (reason required, every change is logged)
router.post('/manual', auth, role('teacher', 'admin'), async (req, res) => {
  const { sessionId, studentId, status, reason } = req.body;
  if (!['present', 'absent'].includes(status)) return res.status(400).json({ error: 'status must be present or absent' });
  if (!reason || reason.trim().length < 3) return res.status(400).json({ error: 'A reason is required' });

  const session = await Session.findById(sessionId);
  if (!session) return res.status(404).json({ error: 'Session not found' });
  if (req.user.role === 'teacher' && String(session.teacher) !== req.user.id)
    return res.status(403).json({ error: 'This is not your session' });
  if (session.status === 'cancelled') return res.status(400).json({ error: 'Session is cancelled' });

  const student = await User.findOne({ _id: studentId, role: 'student', batch: session.batch });
  if (!student) return res.status(404).json({ error: 'Student is not in this batch' });

  const now = new Date();
  const existing = await Attendance.findOne({ session: session._id, student: student._id });

  if (!existing) {
    const rec = await Attendance.create({
      session: session._id, student: student._id, status, method: 'manual',
      reason, markedBy: req.user.id, markedAt: now,
      log: [{ by: req.user.id, from: 'pending', to: status, reason, at: now }],
    });
    return res.status(201).json(rec);
  }

  existing.log.push({ by: req.user.id, from: existing.status, to: status, reason, at: now });
  existing.status = status; existing.method = 'manual';
  existing.reason = reason; existing.markedBy = req.user.id; existing.markedAt = now;
  await existing.save();
  res.json(existing);
});

// STUDENT: my history
router.get('/my', auth, role('student'), async (req, res) => {
  res.json(await Attendance.find({ student: req.user.id })
    .populate({ path: 'session', select: 'date batch subject', populate: { path: 'subject', select: 'name' } })
    .sort({ markedAt: -1 }));
});

module.exports = router;
