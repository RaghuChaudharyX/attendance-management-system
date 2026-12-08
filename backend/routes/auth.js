const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { auth } = require('../middleware/auth');

const sign = (u) =>
  jwt.sign({ id: u._id, role: u.role, batch: u.batch }, process.env.JWT_SECRET, { expiresIn: '7d' });

// Self-registration is off by default; the admin or the seed script creates accounts
router.post('/register', async (req, res) => {
  if (process.env.ALLOW_SELF_REGISTER !== 'true') return res.status(403).json({ error: 'Registration is closed. Ask the admin to create your account' });
  const { name, rollNo, email, password, batch } = req.body;
  if (!name || !rollNo || !email || !password || !batch)
    return res.status(400).json({ error: 'name, rollNo, email, password, batch required' });
  try {
    const user = await User.create({
      name, rollNo, email, batch, role: 'student',
      passwordHash: await bcrypt.hash(password, 10),
    });
    res.status(201).json({ token: sign(user), user: { id: user._id, name, role: user.role, batch } });
  } catch (e) {
    res.status(e.code === 11000 ? 409 : 500).json({ error: e.code === 11000 ? 'Email or roll no already exists' : e.message });
  }
});

router.post('/login', async (req, res) => {
  const id = String(req.body.id || req.body.email || '').trim();
  const user = id && await User.findOne({ $or: [{ email: id.toLowerCase() }, { rollNo: id }] });
  if (!user || !(await bcrypt.compare(req.body.password || '', user.passwordHash)))
    return res.status(401).json({ error: 'Wrong roll number/email or password' });
  res.json({ token: sign(user), user: { id: user._id, name: user.name, role: user.role, batch: user.batch } });
});

router.get('/me', auth, async (req, res) => {
  const o = (await User.findById(req.user.id).select('-passwordHash')).toObject();
  const faceEnrolled = !!o.faceDescriptors?.length;
  delete o.faceDescriptors;
  res.json({ ...o, faceEnrolled });
});

module.exports = router;
