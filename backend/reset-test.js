// node reset-test.js                 -> delete all sessions, attendance and challenges
// node reset-test.js 2438052         -> delete attendance and challenges of one student (roll number or email)
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');
const Session = require('./models/Session');
const Attendance = require('./models/Attendance');
const Challenge = require('./models/Challenge');

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  const id = process.argv[2];
  if (id) {
    const u = await User.findOne({ $or: [{ email: id.toLowerCase() }, { rollNo: id }] });
    if (!u) { console.log('Student not found'); process.exit(1); }
    const a = await Attendance.deleteMany({ student: u._id });
    const c = await Challenge.deleteMany({ student: u._id });
    console.log(`${u.name}: ${a.deletedCount} attendance records and ${c.deletedCount} challenges deleted`);
  } else {
    const a = await Attendance.deleteMany({});
    const c = await Challenge.deleteMany({});
    const s = await Session.deleteMany({});
    console.log(`${s.deletedCount} sessions, ${a.deletedCount} attendance records and ${c.deletedCount} challenges deleted`);
  }
  process.exit(0);
})();
