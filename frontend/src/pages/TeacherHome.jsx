import { useEffect, useState } from 'react';
import { api } from '../api.js';

const post = (path, body) => api(path, { method: 'POST', body });

export default function TeacherHome({ user, onLogout }) {
  const [sessions, setSessions] = useState([]);
  const [slots, setSlots] = useState([]);
  const [mine, setMine] = useState([]);
  const [open, setOpen] = useState(null);
  const [msg, setMsg] = useState('');

  const load = async () => {
    setSessions(await api('/sessions/today'));
    setSlots(await api('/timetable?day=' + new Date().getDay()));
    setMine(await api('/timetable'));
  };

  // my distinct subject + batch pairs (for starting an extra class)
  const extra = [...new Map(mine.map((t) => [`${t.subject?._id}-${t.batch}`, t])).values()];
  const view = async (id) => setOpen(await api(`/sessions/${id}/attendance`));

  useEffect(() => { load().catch((e) => setMsg(e.message)); }, []);

  const act = async (fn) => {
    try { setMsg(''); await fn(); await load(); if (open) await view(open.session._id); }
    catch (e) { setMsg(e.message); }
  };

  const reset = (what, r) => {
    if (confirm(`Reset ${what} for ${r.name}?`)) act(() => post(`/${what}/reset`, { studentId: r.studentId }));
  };

  const mark = (studentId, status) => {
    const reason = prompt('Enter a reason (required):');
    if (reason) act(() => post('/attendance/manual', { sessionId: open.session._id, studentId, status, reason }));
  };

  return (
    <div>
      <h2>{user.name} <button className="ghost" onClick={onLogout}>Logout</button></h2>

      <h3>Today's timetable</h3>
      {slots.length === 0 && <p>No classes today</p>}
      {slots.map((t) => (
        <div className="row" key={t._id}>
          <b>{t.startTime}-{t.endTime}</b> <span>{t.subject?.name}</span>
          {t.type && <span className="tag">{t.type}</span>} {t.room && <span>{t.room}</span>} <span className="tag">{t.batch}</span>
          <button onClick={() => act(() => post('/sessions/start', { timetableId: t._id }))}>Start</button>
        </div>
      ))}

      <h3>Start an extra class</h3>
      <div className="card">
        {extra.map((t) => (
          <button key={t._id} className="ghost" onClick={() => act(() => post('/sessions/start', { subject: t.subject._id, batch: t.batch }))}>
            {t.subject?.name} ({t.batch})
          </button>
        ))}
        {extra.length === 0 && <span>No subjects assigned</span>}
      </div>

      <h3>Today's sessions</h3>
      {sessions.length === 0 && <p>No sessions</p>}
      {sessions.map((s) => (
        <div className="row" key={s._id}>
          <b>{s.subject?.name}</b> {s.type && <span className="tag">{s.type}</span>} {s.room && <span>{s.room}</span>}
          <span className="tag">{s.batch}</span> <span className={'tag ' + (s.status === 'active' ? 'ok' : '')}>{s.status}</span>
          <small>({s.startedBy})</small>
          <button className="ghost" onClick={() => view(s._id)}>List</button>
          {s.status === 'active'
            ? <>
                <button onClick={() => act(() => post(`/sessions/${s._id}/close`))}>Close</button>
                <button className="red" onClick={() => act(() => post(`/sessions/${s._id}/cancel`))}>Cancel</button>
              </>
            : <button onClick={() => act(() => post(`/sessions/${s._id}/restart`))}>Restart (15 min)</button>}
        </div>
      ))}

      {open && <>
        <h3>{open.session.batch} | {open.session.status}</h3>
        <table>
          <thead><tr><th>Roll</th><th>Name</th><th>Status</th><th>Method</th><th>Reason</th><th></th></tr></thead>
          <tbody>
            {open.list.map((r) => (
              <tr key={r.studentId}>
                <td>{r.rollNo}</td><td>{r.name}</td>
                <td><span className={'tag ' + (r.status === 'present' ? 'ok' : r.status === 'absent' ? 'no' : '')}>{r.status}</span></td>
                <td>{r.method}</td><td>{r.reason}</td>
                <td>
                  <button onClick={() => mark(r.studentId, 'present')}>P</button>{' '}
                  <button className="red" onClick={() => mark(r.studentId, 'absent')}>A</button>{' '}
                  <button className="ghost" onClick={() => reset('face', r)}>Reset face</button>{' '}
                  <button className="ghost" onClick={() => reset('device', r)}>Reset device</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </>}
      {msg && <p className="msg">{msg}</p>}
    </div>
  );
}
