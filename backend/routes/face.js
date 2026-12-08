const router = require('express').Router();
const User = require('../models/User');
const { auth, role } = require('../middleware/auth');
const { valid, dist } = require('../utils/face');
const { ipAllowed, NETWORK_MSG } = require('../utils/network');
const { verifyDevice, bindDevice } = require('../utils/device');

// STUDENT: enroll face (one time, 3-8 samples)
router.post('/enroll', auth, role('student'), async (req, res) => {
  const { descriptors } = req.body;
  if (!Array.isArray(descriptors) || descriptors.length < 3 || descriptors.length > 8 || !descriptors.every(valid))
    return res.status(400).json({ error: 'Send 3 to 8 valid face samples' });

  if (!ipAllowed(req)) return res.status(403).json({ error: NETWORK_MSG });
  const user = await User.findById(req.user.id);
  const deviceId = req.headers['x-device-id'];
  const de = await verifyDevice(user, deviceId);
  if (de) return res.status(403).json({ error: de });
  if (user.faceDescriptors?.length)
    return res.status(409).json({ error: 'Face is already enrolled. Ask your teacher to reset it' });

  // all samples must belong to the same person
  const spread = Math.max(...descriptors.map((d) => dist(descriptors[0], d)));
  if (spread > 0.6)
    return res.status(400).json({ error: 'Samples do not look alike. Please try again (one person, good light)' });

  user.faceDescriptors = descriptors;
  await user.save();
  const be = await bindDevice(user._id, deviceId); // the device is bound at enrollment
  if (be) return res.status(409).json({ error: be });
  res.json({ ok: true, samples: descriptors.length });
});

// TEACHER: reset a student's face (new phone/face, wrong enrollment)
router.post('/reset', auth, role('teacher', 'admin'), async (req, res) => {
  const u = await User.findOneAndUpdate({ _id: req.body.studentId, role: 'student' }, { $unset: { faceDescriptors: 1 } });
  if (!u) return res.status(404).json({ error: 'Student not found' });
  console.log(`[face reset] student ${u._id} by ${req.user.id}`);
  res.json({ ok: true });
});

module.exports = router;
