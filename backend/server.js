require('dotenv').config();
require('express-async-errors');
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');

['User', 'Subject', 'Timetable', 'Session', 'Attendance', 'Challenge'].forEach((m) => require(`./models/${m}`));

const app = express();
app.set('trust proxy', 'loopback'); // real client IP from the Vite proxy (x-forwarded-for)
app.use(cors());
app.use(express.json({ limit: '5mb' }));

app.use('/api/auth', require('./routes/auth'));
app.use('/api/timetable', require('./routes/timetable'));
app.use('/api/sessions', require('./routes/sessions'));
app.use('/api/attendance', require('./routes/attendance'));
app.use('/api/face', require('./routes/face'));
app.use('/api/challenge', require('./routes/challenge'));
app.use('/api/device', require('./routes/device'));
app.use('/api/admin', require('./routes/admin'));
app.get('/api/health', (_, res) => res.json({ ok: true }));

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: err.message });
});

connectDB().then(() => {
  require('./jobs/sessionScheduler')();
  app.listen(process.env.PORT || 5000, '0.0.0.0', () =>
    console.log(`Server running on port ${process.env.PORT || 5000}`));
}).catch((e) => { console.error(e); process.exit(1); });
