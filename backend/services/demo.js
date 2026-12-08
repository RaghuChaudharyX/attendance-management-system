const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Subject = require('../models/Subject');
const Timetable = require('../models/Timetable');
const Session = require('../models/Session');
const Attendance = require('../models/Attendance');
const Challenge = require('../models/Challenge');
const { setSetting } = require('./settings');
const data = require('../data/class.json');

const DEFAULT_PASSWORD = '123456';

// Loads the real class (BCA 5th Sem): teachers, subjects, weekly timetable and students from data/class.json.
// Removes all students/teachers/subjects/timetable/sessions/attendance first. Admin users are kept.
// Device binding is switched OFF so every student can be demonstrated on one device.
exports.resetDemo = async () => {
  await Promise.all([
    Attendance.deleteMany({}), Challenge.deleteMany({}), Session.deleteMany({}),
    Timetable.deleteMany({}), Subject.deleteMany({}),
    User.deleteMany({ role: { $in: ['student', 'teacher'] } }),
  ]);

  const passwordHash = await bcrypt.hash(DEFAULT_PASSWORD, 10);

  const teachers = {};
  for (const t of data.teachers)
    teachers[t.key] = await User.create({ name: t.name, email: t.email, role: 'teacher', passwordHash });

  const subjects = {};
  for (const s of data.subjects)
    subjects[s.key] = await Subject.create({ name: s.name, code: s.code, teacher: teachers[s.teacher]._id });

  await Timetable.insertMany(data.timetable.map((t) => ({
    subject: subjects[t.subject]._id,
    teacher: teachers[data.subjects.find((s) => s.key === t.subject).teacher]._id,
    batch: data.batch, day: t.day, type: t.type, startTime: t.startTime, endTime: t.endTime, room: t.room,
  })));

  // Students log in with their roll number; the email is only an internal placeholder.
  await User.insertMany(data.students.map((s) => ({
    name: s.name, rollNo: s.rollNo, email: `${s.rollNo}@students.local`,
    batch: data.batch, role: 'student', passwordHash,
  })));

  await setSetting('deviceBinding', false);
  return { batch: data.batch, students: data.students.length, teachers: data.teachers.length, slots: data.timetable.length };
};
