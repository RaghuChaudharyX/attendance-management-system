// India time (IST) helpers. hhmm strings compare correctly with < > operators.
const DAYS = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

function nowIST(d = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', weekday: 'short', hourCycle: 'h23',
  }).formatToParts(d);
  const g = (t) => parts.find((p) => p.type === t).value;
  return {
    date: `${g('year')}-${g('month')}-${g('day')}`,
    hhmm: `${g('hour')}:${g('minute')}`,
    day: DAYS[g('weekday')],
  };
}

// "2026-12-02" + "09:30" -> Date (IST)
const istToDate = (date, hhmm) => new Date(`${date}T${hhmm}:00+05:30`);

module.exports = { nowIST, istToDate };
