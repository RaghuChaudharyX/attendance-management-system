const router = require('express').Router();
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const User = require('../models/User');
const Subject = require('../models/Subject');
const Timetable = require('../models/Timetable');
const Attendance = require('../models/Attendance');
const Challenge = require('../models/Challenge');
const Session = require('../models/Session');
const { resetDemo } = require('../services/demo');
const { nowIST } = require('../utils/time');
const { getSetting, setSetting } = require('../services/settings');
const { auth, role } = require('../middleware/auth');

router.use(auth, role('admin'));
router.param('id', (req, res, next, id) =>
  mongoose.isValidObjectId(id) ? next() : res.status(400).json({ error: 'Invalid id' }));

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const bad = (res, msg, code = 400) => res.status(code).json({ error: msg });
const DUP = 'Email or roll number already exists';

// ---------- users ----------
router.get('/users', async (req, res) => {
  const q = {};
  if (['student', 'teacher'].includes(req.query.role)) q.role = req.query.role;
  if (req.query.batch) q.batch = req.query.batch;
  const [users, enrolled] = await Promise.all([
    User.find(q).select('name email rollNo batch role deviceId').sort({ batch: 1, rollNo: 1, name: 1 }).lean(),
    User.find({ ...q, 'faceDescriptors.0': { $exists: true } }).select('_id').lean(),
  ]);
  const set = new Set(enrolled.map((u) => String(u._id)));
  res.json(users.map((u) => ({
    _id: u._id, name: u.name, email: u.email, rollNo: u.rollNo, batch: u.batch, role: u.role,
    deviceBound: !!u.deviceId, faceEnrolled: set.has(String(u._id)),
  })));
});

router.get('/batches', async (_req, res) => {
  res.json((await User.distinct('batch', { role: 'student' })).filter(Boolean).sort());
});

router.post('/teachers', async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) return bad(res, 'name, email and password are required');
  try {
    const u = await User.create({ name, email, role: 'teacher', passwordHash: await bcrypt.hash(password, 10) });
    res.status(201).json({ _id: u._id });
  } catch (e) { if (e.code === 11000) return bad(res, DUP, 409); throw e; }
});

router.post('/students', async (req, res) => {
  const { name, rollNo, email, password, batch } = req.body;
  if (!name || !rollNo || !email || !password || !batch) return bad(res, 'name, rollNo, email, password and batch are required');
  try {
    const u = await User.create({ name, rollNo, email, batch, role: 'student', passwordHash: await bcrypt.hash(password, 10) });
    res.status(201).json({ _id: u._id });
  } catch (e) { if (e.code === 11000) return bad(res, DUP, 409); throw e; }
});

// csv lines: name,rollNo,email   (all students of one batch at once)
router.post('/students/bulk', async (req, res) => {
  const { batch, csv, password } = req.body;
  if (!batch || !csv) return bad(res, 'batch and csv are required');
  const passwordHash = await bcrypt.hash(password || '123456', 10);
  let created = 0;
  const errors = [];
  const lines = String(csv).split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].trim();
    if (!t) continue;
    const [name, rollNo, email] = t.split(',').map((x) => x.trim());
    if (/^name$/i.test(name)) continue; // header line
    if (!name || !rollNo || !email) { errors.push(`Line ${i + 1}: name, rollNo and email are all required`); continue; }
    try {
      await User.create({ name, rollNo, email, batch, role: 'student', passwordHash });
      created++;
    } catch (e) {
      errors.push(`Line ${i + 1} (${rollNo}): ${e.code === 11000 ? 'email/roll number already exists' : e.message}`);
    }
  }
  res.json({ created, errors });
});

router.post('/users/:id/password', async (req, res) => {
  const { password } = req.body;
  if (!password || password.length < 4) return bad(res, 'Password must be at least 4 characters');
  const u = await User.findOneAndUpdate(
    { _id: req.params.id, role: { $in: ['student', 'teacher'] } },
    { passwordHash: await bcrypt.hash(password, 10) }
  );
  if (!u) return bad(res, 'User not found', 404);
  res.json({ ok: true });
});

router.delete('/users/:id', async (req, res) => {
  const u = await User.findOne({ _id: req.params.id, role: { $in: ['student', 'teacher'] } });
  if (!u) return bad(res, 'User not found', 404);
  if (u.role === 'teacher' && ((await Subject.exists({ teacher: u._id })) || (await Timetable.exists({ teacher: u._id }))))
    return bad(res, 'Remove the subjects and timetable of this teacher first', 409);
  await Promise.all([Attendance.deleteMany({ student: u._id }), Challenge.deleteMany({ student: u._id }), u.deleteOne()]);
  res.json({ ok: true });
});

// ---------- subjects ----------
router.get('/subjects', async (_req, res) => {
  res.json(await Subject.find().populate('teacher', 'name').sort({ name: 1 }));
});

router.post('/subjects', async (req, res) => {
  const { name, code, teacher } = req.body;
  if (!name || !mongoose.isValidObjectId(teacher)) return bad(res, 'name and teacher are required');
  if (!(await User.exists({ _id: teacher, role: 'teacher' }))) return bad(res, 'Teacher not found', 404);
  res.status(201).json(await Subject.create({ name, code, teacher }));
});

router.delete('/subjects/:id', async (req, res) => {
  if (await Timetable.exists({ subject: req.params.id })) return bad(res, 'Remove the timetable of this subject first', 409);
  await Subject.deleteOne({ _id: req.params.id });
  res.json({ ok: true });
});

// ---------- timetable ----------
router.get('/timetable', async (_req, res) => {
  res.json(await Timetable.find().populate('subject', 'name code').populate('teacher', 'name').sort({ batch: 1, day: 1, startTime: 1 }));
});

router.post('/timetable', async (req, res) => {
  const { subject, batch, startTime, endTime, room, type } = req.body;
  const day = Number(req.body.day);
  if (!mongoose.isValidObjectId(subject) || !batch) return bad(res, 'subject and batch are required');
  if (!Number.isInteger(day) || day < 0 || day > 6) return bad(res, 'day must be 0-6');
  if (!HHMM.test(startTime || '') || !HHMM.test(endTime || '') || endTime <= startTime)
    return bad(res, 'Give times as HH:mm, and the end must be after the start');
  const sub = await Subject.findById(subject);
  if (!sub) return bad(res, 'Subject not found', 404);
  if (!sub.teacher) return bad(res, 'This subject has no teacher set');

  const clash = await Timetable.findOne({
    day, startTime: { $lt: endTime }, endTime: { $gt: startTime },
    $or: [{ teacher: sub.teacher }, { batch }],
  });
  if (clash) return bad(res, 'The teacher or batch already has another class at this time', 409);

  res.status(201).json(await Timetable.create({ subject: sub._id, teacher: sub.teacher, batch, day, startTime, endTime, room, type }));
});

router.delete('/timetable/:id', async (req, res) => {
  await Timetable.deleteOne({ _id: req.params.id });
  res.json({ ok: true });
});

// ---------- live classes (start any class at any time, e.g. for a demo) ----------
router.get('/sessions/today', async (_req, res) => {
  res.json(await Session.find({ date: nowIST().date })
    .populate('subject', 'name code').populate('teacher', 'name').sort({ startedAt: -1 }));
});

router.post('/sessions/start', async (req, res) => {
  const { subject, batch } = req.body;
  const minutes = Math.min(Math.max(Number(req.body.minutes) || 30, 1), 180);
  if (!mongoose.isValidObjectId(subject) || !batch) return bad(res, 'subject and batch are required');
  const sub = await Subject.findById(subject);
  if (!sub || !sub.teacher) return bad(res, 'Subject or its teacher not found', 404);
  if (await Session.exists({ subject: sub._id, batch, status: 'active', expiresAt: { $gt: new Date() } }))
    return bad(res, 'An active session for this subject and batch already exists. Close it first', 409);

  const now = new Date();
  res.status(201).json(await Session.create({
    subject: sub._id, teacher: sub.teacher, batch, date: nowIST().date,
    startedAt: now, expiresAt: new Date(now.getTime() + minutes * 60000), startedBy: 'manual',
  }));
});

// ---------- reset & settings ----------
router.post('/reset', async (req, res) => {
  const { scope } = req.body;
  if (scope === 'attendance') {
    await Promise.all([Session.deleteMany({}), Attendance.deleteMany({}), Challenge.deleteMany({})]);
    return res.json({ message: 'Sessions, attendance and challenges were deleted. Ask the teacher to press "Start"' });
  }
  if (scope === 'biometrics') {
    const r = await User.updateMany({ role: 'student' }, { $unset: { faceDescriptors: 1, deviceId: 1 } });
    return res.json({ message: `Face and device reset for ${r.modifiedCount} students` });
  }
  if (scope === 'demo') {
    await resetDemo();
    return res.json({ message: 'Class data reloaded: students, teachers, subjects and timetable (device binding OFF)' });
  }
  bad(res, 'scope must be attendance, biometrics or demo');
});

router.get('/settings', async (_req, res) => {
  res.json({ deviceBinding: await getSetting('deviceBinding', true) });
});

router.post('/settings', async (req, res) => {
  if (typeof req.body.deviceBinding !== 'boolean') return bad(res, 'deviceBinding must be true or false');
  await setSetting('deviceBinding', req.body.deviceBinding);
  res.json({ ok: true });
});

module.exports = router;
