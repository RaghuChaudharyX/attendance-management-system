// Creates the admin account and loads the real class data (data/class.json).
// Existing students, teachers, subjects, timetable, sessions and attendance are replaced.
require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User');
const { resetDemo } = require('./services/demo');

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  await User.findOneAndUpdate(
    { email: 'admin@test.com' },
    { $set: { name: 'Admin', role: 'admin', passwordHash: await bcrypt.hash('admin123', 10) } },
    { upsert: true, setDefaultsOnInsert: true }
  );
  const r = await resetDemo();
  console.log(`Seed done: ${r.students} students (${r.batch}), ${r.teachers} teachers, ${r.slots} timetable slots`);
  console.log('Admin   : admin@test.com / admin123');
  console.log('Students: roll number / 123456  (example: 2438052)');
  console.log('Teachers: see data/class.json (example: saksham@test.com / 123456)');
  process.exit(0);
})();
