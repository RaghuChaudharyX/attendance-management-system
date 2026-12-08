const Session = require('../models/Session');
const Attendance = require('../models/Attendance');
const User = require('../models/User');

// Close the session and mark everyone who did not mark as absent
async function closeSession(session) {
  session.status = 'closed';
  await session.save();

  const students = await User.find({ role: 'student', batch: session.batch }).select('_id');
  const done = await Attendance.find({ session: session._id }).select('student');
  const doneSet = new Set(done.map((a) => String(a.student)));

  const absent = students
    .filter((s) => !doneSet.has(String(s._id)))
    .map((s) => ({ session: session._id, student: s._id, status: 'absent', method: 'system' }));

  if (absent.length) await Attendance.insertMany(absent, { ordered: false }).catch(() => {});
}

async function closeExpiredSessions() {
  const list = await Session.find({ status: 'active', expiresAt: { $lte: new Date() } });
  for (const s of list) await closeSession(s);
}

module.exports = { closeSession, closeExpiredSessions };
