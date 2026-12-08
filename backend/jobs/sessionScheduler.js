const cron = require('node-cron');
const Timetable = require('../models/Timetable');
const Session = require('../models/Session');
const { nowIST, istToDate } = require('../utils/time');
const { closeExpiredSessions } = require('../services/sessionService');

const WINDOW = Number(process.env.ATTENDANCE_WINDOW_MIN || 15);

async function tick() {
  const { date, hhmm, day } = nowIST();

  // 1) a class is running and has no session yet -> start it automatically
  const running = await Timetable.find({ day, startTime: { $lte: hhmm }, endTime: { $gt: hhmm } });
  for (const t of running) {
    if (await Session.exists({ timetable: t._id, date })) continue; // cancelled/closed sessions count too

    const startedAt = istToDate(date, t.startTime);
    const expiresAt = new Date(Math.min(startedAt.getTime() + WINDOW * 60000, istToDate(date, t.endTime).getTime()));
    if (expiresAt <= new Date()) continue; // the window is already over; the teacher can start it manually

    await Session.create({
      timetable: t._id, subject: t.subject, teacher: t.teacher, batch: t.batch, type: t.type, room: t.room,
      date, startedAt, expiresAt, startedBy: 'auto',
    }).catch(() => {}); // ignore duplicate race
    console.log(`[auto] session started: ${t.batch} ${t.startTime}`);
  }

  // 2) window over -> close the session and mark absentees
  await closeExpiredSessions();
}

module.exports = () => {
  cron.schedule('* * * * *', () => tick().catch(console.error), { timezone: 'Asia/Kolkata' });
  tick().catch(console.error); // once at server start
};
