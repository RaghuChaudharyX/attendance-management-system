const router = require('express').Router();
const Session = require('../models/Session');
const Timetable = require('../models/Timetable');
const Attendance = require('../models/Attendance');
const Challenge = require('../models/Challenge');
const User = require('../models/User');
const { auth, role } = require('../middleware/auth');
const { nowIST } = require('../utils/time');
const { closeSession } = require('../services/sessionService');

const WINDOW = () => Number(process.env.ATTENDANCE_WINDOW_MIN || 15);

// today's sessions: student -> own batch, teacher -> own
router.get('/today', auth, async (req, res) => {
  const { date } = nowIST();
  const q = { date, ...(req.user.role === 'student' ? { batch: req.user.batch } : { teacher: req.user.id }) };
  const sessions = await Session.find(q).populate('subject', 'name code').sort({ startedAt: 1 });

  if (req.user.role !== 'student') return res.json(sessions);
  const mine = await Attendance.find({ student: req.user.id, session: { $in: sessions.map((s) => s._id) } });
  const map = Object.fromEntries(mine.map((a) => [String(a.session), a.status]));
  res.json(sessions.map((s) => ({ ...s.toObject(), myStatus: map[String(s._id)] || null })));
});

// manual start: from a timetable slot, or an extra class ({subject, batch})
router.post('/start', auth, role('teacher'), async (req, res) => {
  const { timetableId, subject, batch } = req.body;
  const { date } = nowIST();
  const startedAt = new Date();
  let data;

  if (timetableId) {
    const t = await Timetable.findById(timetableId);
    if (!t || String(t.teacher) !== req.user.id) return res.status(404).json({ error: 'Timetable entry not found' });
    if (await Session.exists({ timetable: t._id, date }))
      return res.status(409).json({ error: 'A session for this slot already exists today' });
    data = { timetable: t._id, subject: t.subject, batch: t.batch, type: t.type, room: t.room };
  } else if (subject && batch) {
    data = { subject, batch };
  } else {
    return res.status(400).json({ error: 'Provide timetableId or (subject + batch)' });
  }

  const session = await Session.create({
    ...data, teacher: req.user.id, date, startedAt,
    expiresAt: new Date(startedAt.getTime() + WINDOW() * 60000), startedBy: 'manual',
  });
  res.status(201).json(session);
});

const ownSession = async (req, res) => {
  const s = await Session.findById(req.params.id);
  if (!s) { res.status(404).json({ error: 'Session not found' }); return null; }
  if (req.user.role === 'teacher' && String(s.teacher) !== req.user.id) {
    res.status(403).json({ error: 'This is not your session' }); return null;
  }
  return s;
};

router.post('/:id/cancel', auth, role('teacher', 'admin'), async (req, res) => {
  const s = await ownSession(req, res); if (!s) return;
  s.status = 'cancelled'; await s.save();
  res.json(s);
});

// restart a session: a fresh 15-minute window; system-generated absences are removed (present/manual stay)
router.post('/:id/restart', auth, role('teacher', 'admin'), async (req, res) => {
  const s = await ownSession(req, res); if (!s) return;
  s.status = 'active';
  const minutes = Math.min(Math.max(Number(req.body.minutes) || WINDOW(), 1), 180);
  s.expiresAt = new Date(Date.now() + minutes * 60000);
  await s.save();
  await Promise.all([Attendance.deleteMany({ session: s._id, method: 'system' }), Challenge.deleteMany({ session: s._id })]);
  res.json(s);
});

router.post('/:id/close', auth, role('teacher', 'admin'), async (req, res) => {
  const s = await ownSession(req, res); if (!s) return;
  if (s.status === 'active') await closeSession(s);
  res.json(s);
});

// teacher: full batch list (present / absent / pending)
router.get('/:id/attendance', auth, role('teacher', 'admin'), async (req, res) => {
  const s = await ownSession(req, res); if (!s) return;
  const students = await User.find({ role: 'student', batch: s.batch }).select('name rollNo').sort({ rollNo: 1 });
  const records = await Attendance.find({ session: s._id });
  const map = Object.fromEntries(records.map((a) => [String(a.student), a]));
  res.json({
    session: s,
    list: students.map((st) => {
      const a = map[String(st._id)];
      return { studentId: st._id, name: st.name, rollNo: st.rollNo,
               status: a ? a.status : 'pending', method: a?.method || null, reason: a?.reason || null };
    }),
  });
});

module.exports = router;
