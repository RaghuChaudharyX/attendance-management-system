const router = require('express').Router();
const Timetable = require('../models/Timetable');
const { auth, role } = require('../middleware/auth');

// student: own batch | teacher: own classes | optional ?day=0-6
router.get('/', auth, async (req, res) => {
  const q = req.user.role === 'student' ? { batch: req.user.batch }
          : req.user.role === 'teacher' ? { teacher: req.user.id } : {};
  if (req.query.day !== undefined) q.day = Number(req.query.day);
  res.json(await Timetable.find(q).populate('subject', 'name code').sort({ day: 1, startTime: 1 }));
});

router.post('/', auth, role('teacher', 'admin'), async (req, res) => {
  const { subject, batch, day, startTime, endTime, room } = req.body;
  const teacher = req.user.role === 'teacher' ? req.user.id : req.body.teacher;
  if (!subject || !batch || day === undefined || !startTime || !endTime || !teacher)
    return res.status(400).json({ error: 'subject, batch, day, startTime, endTime required' });
  res.status(201).json(await Timetable.create({ subject, teacher, batch, day, startTime, endTime, room }));
});

module.exports = router;
