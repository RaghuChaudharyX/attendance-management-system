const router = require('express').Router();
const User = require('../models/User');
const { auth, role } = require('../middleware/auth');

// TEACHER: remove a student's device binding (new phone / cleared browser data)
router.post('/reset', auth, role('teacher', 'admin'), async (req, res) => {
  const u = await User.findOneAndUpdate({ _id: req.body.studentId, role: 'student' }, { $unset: { deviceId: 1 } });
  if (!u) return res.status(404).json({ error: 'Student not found' });
  console.log(`[device reset] student ${u._id} by ${req.user.id}`);
  res.json({ ok: true });
});

module.exports = router;
