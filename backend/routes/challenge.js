const router = require('express').Router();
const crypto = require('crypto');
const Session = require('../models/Session');
const Attendance = require('../models/Attendance');
const Challenge = require('../models/Challenge');
const User = require('../models/User');
const { auth, role } = require('../middleware/auth');
const { sessionError } = require('../services/checks');
const { ipAllowed, NETWORK_MSG } = require('../utils/network');
const { verifyDevice } = require('../utils/device');

const TTL_MS = 25000;   // the challenge is valid for 25 seconds
const MAX_TRIES = 10;   // maximum challenges one student can request per session

// STUDENT: request a random finger challenge
router.post('/', auth, role('student'), async (req, res) => {
  const session = await Session.findById(req.body.sessionId);
  const se = sessionError(session, req.user);
  if (se) return res.status(se.code).json({ error: se.error });
  if (!ipAllowed(req)) return res.status(403).json({ error: NETWORK_MSG });

  const user = await User.findById(req.user.id).select('faceDescriptors deviceId');
  if (!user.faceDescriptors?.length) return res.status(400).json({ error: 'Enroll your face first' });
  const de = await verifyDevice(user, req.headers['x-device-id']);
  if (de) return res.status(403).json({ error: de });

  if (await Attendance.exists({ session: session._id, student: user._id }))
    return res.status(409).json({ error: 'Attendance is already marked' });
  if ((await Challenge.countDocuments({ session: session._id, student: user._id })) >= MAX_TRIES)
    return res.status(429).json({ error: 'Too many attempts. Ask your teacher to mark attendance manually' });

  const ch = await Challenge.create({
    session: session._id, student: user._id,
    fingers: crypto.randomInt(1, 6),
    nonce: crypto.randomBytes(8).toString('hex'),
    expiresAt: new Date(Date.now() + TTL_MS),
  });
  res.status(201).json({ challengeId: ch._id, nonce: ch.nonce, fingers: ch.fingers, expiresInMs: TTL_MS });
});

module.exports = router;
