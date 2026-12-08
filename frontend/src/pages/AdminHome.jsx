import { useEffect, useState } from 'react';
import { api } from '../api.js';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const TYPES = ['Lecture', 'Tutorial', 'Lab', 'Project', 'Mentoring'];
const post = (p, body) => api(p, { method: 'POST', body });
const del = (p) => api(p, { method: 'DELETE' });

export default function AdminHome({ user, onLogout }) {
  const [tab, setTab] = useState('live');
  const [msg, setMsg] = useState('');

  // run an action; ok(result) gives the success message, errors are shown as they are
  const run = async (fn, ok) => {
    try { const r = await fn(); setMsg(ok ? ok(r) : ''); return true; }
    catch (e) { setMsg(e.message); return false; }
  };

  const tabs = { live: 'Live class', students: 'Students', teachers: 'Teachers', subjects: 'Subjects', timetable: 'Timetable', reset: 'Reset & Settings' };
  return (
    <div>
      <h2>Admin: {user.name} <button className="ghost" onClick={onLogout}>Logout</button></h2>
      <div className="tabs">
        {Object.entries(tabs).map(([k, v]) => (
          <button key={k} className={tab === k ? '' : 'ghost'} onClick={() => { setTab(k); setMsg(''); }}>{v}</button>
        ))}
      </div>
      {msg && <p className="msg">{msg}</p>}
      {tab === 'live' && <Live run={run} />}
      {tab === 'students' && <Students run={run} />}
      {tab === 'teachers' && <Teachers run={run} />}
      {tab === 'subjects' && <Subjects run={run} />}
      {tab === 'timetable' && <TimetableTab run={run} />}
      {tab === 'reset' && <Reset run={run} />}
    </div>
  );
}

function Live({ run }) {
  const [subjects, setSubjects] = useState([]);
  const [batches, setBatches] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [open, setOpen] = useState(null);
  const [f, setF] = useState({ subject: '', batch: 'BCA-5', minutes: '30' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const load = () => {
    api('/admin/sessions/today').then(setSessions);
    api('/admin/subjects').then(setSubjects);
    api('/admin/batches').then(setBatches);
  };
  const view = (id) => api(`/sessions/${id}/attendance`).then(setOpen);
  useEffect(load, []);

  // keep the open attendance list fresh while students mark their attendance
  const openId = open?.session?._id;
  useEffect(() => {
    if (!openId) return;
    const t = setInterval(() => { view(openId); load(); }, 5000);
    return () => clearInterval(t);
  }, [openId]);

  const act = async (fn, ok) => { if (await run(fn, ok)) { load(); if (openId) view(openId); } };

  const start = async (e) => {
    e.preventDefault();
    await run(() => post('/admin/sessions/start', f).then((s) => { view(s._id); return s; }), () => 'Class started. Students can mark attendance now');
    load();
  };
  const mark = (studentId, status) => {
    const reason = prompt('Enter a reason (required):');
    if (reason) act(() => post('/attendance/manual', { sessionId: openId, studentId, status, reason }), () => 'Updated');
  };

  return (
    <div>
      <form onSubmit={start}>
        <b>Start a class right now</b><br />
        <select value={f.subject} onChange={set('subject')}>
          <option value="">Choose a subject</option>
          {subjects.map((s) => <option key={s._id} value={s._id}>{s.name} ({s.teacher?.name})</option>)}
        </select>{' '}
        <input list="live-batches" value={f.batch} onChange={set('batch')} size="8" />
        <datalist id="live-batches">{batches.map((b) => <option key={b} value={b} />)}</datalist>{' '}
        <select value={f.minutes} onChange={set('minutes')}>
          {[5, 10, 15, 30, 60, 120].map((m) => <option key={m} value={m}>{m} min</option>)}
        </select>{' '}
        <button>Start now</button>
      </form>

      <h3>Today's sessions</h3>
      {sessions.length === 0 && <p>No sessions yet</p>}
      {sessions.map((s) => (
        <div className="row" key={s._id}>
          <b>{s.subject?.name}</b> {s.type && <span className="tag">{s.type}</span>} <span className="tag">{s.batch}</span>
          <span className={'tag ' + (s.status === 'active' ? 'ok' : '')}>{s.status}</span>
          <small>{s.teacher?.name} | till {new Date(s.expiresAt).toLocaleTimeString()}</small>
          <button className="ghost" onClick={() => view(s._id)}>Attendance list</button>
          {s.status === 'active'
            ? <>
                <button onClick={() => act(() => post(`/sessions/${s._id}/close`), () => 'Session closed')}>Close</button>
                <button className="red" onClick={() => act(() => post(`/sessions/${s._id}/cancel`), () => 'Session cancelled')}>Cancel</button>
              </>
            : <button onClick={() => act(() => post(`/sessions/${s._id}/restart`, { minutes: f.minutes }), () => 'Session restarted')}>Restart ({f.minutes} min)</button>}
        </div>
      ))}

      {open && <>
        <h3>{open.session.batch} | {open.session.status} | {open.list.filter((r) => r.status === 'present').length} present of {open.list.length}</h3>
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
                  <button className="red" onClick={() => mark(r.studentId, 'absent')}>A</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </>}
    </div>
  );
}

function UsersTable({ list, student, onPass, onDelete }) {
  return (
    <table>
      <thead><tr><th>Name</th>{student && <><th>Roll</th><th>Batch</th><th>Face</th><th>Device</th></>}<th>Email</th><th></th></tr></thead>
      <tbody>
        {list.map((u) => (
          <tr key={u._id}>
            <td>{u.name}</td>
            {student && <><td>{u.rollNo}</td><td>{u.batch}</td><td>{u.faceEnrolled ? '✔' : '-'}</td><td>{u.deviceBound ? '✔' : '-'}</td></>}
            <td>{u.email}</td>
            <td>
              <button className="ghost" onClick={() => onPass(u)}>Password</button>{' '}
              <button className="red" onClick={() => onDelete(u)}>Delete</button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const useUserActions = (run, load) => ({
  onPass: (u) => { const password = prompt(`New password for ${u.name}:`); if (password) run(() => post(`/admin/users/${u._id}/password`, { password }), () => 'Password changed'); },
  onDelete: async (u) => { if (confirm(`Delete ${u.name}?`)) { await run(() => del(`/admin/users/${u._id}`), () => 'Deleted'); load(); } },
});

function Students({ run }) {
  const [list, setList] = useState([]);
  const [batches, setBatches] = useState([]);
  const [batch, setBatch] = useState('');
  const [f, setF] = useState({ name: '', rollNo: '', email: '', password: '123456', batch: 'BCA-4' });
  const [bulk, setBulk] = useState({ batch: 'BCA-4', password: '123456', csv: '' });

  const load = () => {
    api('/admin/users?role=student' + (batch ? '&batch=' + encodeURIComponent(batch) : '')).then(setList);
    api('/admin/batches').then(setBatches);
  };
  useEffect(load, [batch]);
  const actions = useUserActions(run, load);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const add = async (e) => {
    e.preventDefault();
    if (await run(() => post('/admin/students', f), () => 'Student added')) { setF({ ...f, name: '', rollNo: '', email: '' }); load(); }
  };
  const addBulk = async (e) => {
    e.preventDefault();
    if (await run(() => post('/admin/students/bulk', bulk), (r) => `${r.created} students added` + (r.errors.length ? ' | ' + r.errors.join('; ') : ''))) { setBulk({ ...bulk, csv: '' }); load(); }
  };

  return (
    <div>
      <form onSubmit={add}>
        <b>Add one student</b><br />
        <input placeholder="Name" value={f.name} onChange={set('name')} />{' '}
        <input placeholder="Roll No" value={f.rollNo} onChange={set('rollNo')} />{' '}
        <input placeholder="Email" value={f.email} onChange={set('email')} />{' '}
        <input placeholder="Batch" value={f.batch} onChange={set('batch')} size="8" />{' '}
        <input placeholder="Password" value={f.password} onChange={set('password')} size="10" />{' '}
        <button>Add</button>
      </form>

      <form onSubmit={addBulk}>
        <b>Add many students at once</b> (one per line: <code>name,rollNo,email</code>)<br />
        <input placeholder="Batch" value={bulk.batch} onChange={(e) => setBulk({ ...bulk, batch: e.target.value })} size="8" />{' '}
        <input placeholder="Password" value={bulk.password} onChange={(e) => setBulk({ ...bulk, password: e.target.value })} size="10" /><br />
        <textarea rows="5" cols="60" placeholder={'Name One,2438101,name1@test.com\nName Two,2438102,name2@test.com'}
          value={bulk.csv} onChange={(e) => setBulk({ ...bulk, csv: e.target.value })} /><br />
        <button>Add all</button>
      </form>

      <p>Batch filter: <select value={batch} onChange={(e) => setBatch(e.target.value)}>
        <option value="">All</option>{batches.map((b) => <option key={b}>{b}</option>)}
      </select> ({list.length} students)</p>
      <UsersTable list={list} student {...actions} />
    </div>
  );
}

function Teachers({ run }) {
  const [list, setList] = useState([]);
  const [f, setF] = useState({ name: '', email: '', password: '123456' });
  const load = () => api('/admin/users?role=teacher').then(setList);
  useEffect(() => { load(); }, []);
  const actions = useUserActions(run, load);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const add = async (e) => {
    e.preventDefault();
    if (await run(() => post('/admin/teachers', f), () => 'Teacher added')) { setF({ ...f, name: '', email: '' }); load(); }
  };

  return (
    <div>
      <form onSubmit={add}>
        <b>Add a teacher</b><br />
        <input placeholder="Name" value={f.name} onChange={set('name')} />{' '}
        <input placeholder="Email" value={f.email} onChange={set('email')} />{' '}
        <input placeholder="Password" value={f.password} onChange={set('password')} size="10" />{' '}
        <button>Add</button>
      </form>
      <UsersTable list={list} {...actions} />
    </div>
  );
}

function Subjects({ run }) {
  const [list, setList] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [f, setF] = useState({ name: '', code: '', teacher: '' });
  const load = () => {
    api('/admin/subjects').then(setList);
    api('/admin/users?role=teacher').then(setTeachers);
  };
  useEffect(load, []);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const add = async (e) => {
    e.preventDefault();
    if (await run(() => post('/admin/subjects', f), () => 'Subject added')) { setF({ ...f, name: '', code: '' }); load(); }
  };
  const remove = async (s) => { if (confirm(`Delete ${s.name}?`)) { await run(() => del(`/admin/subjects/${s._id}`), () => 'Deleted'); load(); } };

  return (
    <div>
      <form onSubmit={add}>
        <b>Add a subject</b><br />
        <input placeholder="Subject name" value={f.name} onChange={set('name')} />{' '}
        <input placeholder="Code" value={f.code} onChange={set('code')} size="8" />{' '}
        <select value={f.teacher} onChange={set('teacher')}>
          <option value="">Teacher chuno</option>
          {teachers.map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}
        </select>{' '}
        <button>Add</button>
      </form>
      <table>
        <thead><tr><th>Subject</th><th>Code</th><th>Teacher</th><th></th></tr></thead>
        <tbody>
          {list.map((s) => (
            <tr key={s._id}><td>{s.name}</td><td>{s.code}</td><td>{s.teacher?.name}</td>
              <td><button className="red" onClick={() => remove(s)}>Delete</button></td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TimetableTab({ run }) {
  const [list, setList] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [batches, setBatches] = useState([]);
  const [f, setF] = useState({ subject: '', batch: 'BCA-4', day: String(new Date().getDay()), startTime: '09:00', endTime: '10:00', room: '', type: 'Lecture' });
  const load = () => {
    api('/admin/timetable').then(setList);
    api('/admin/subjects').then(setSubjects);
    api('/admin/batches').then(setBatches);
  };
  useEffect(load, []);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const add = async (e) => {
    e.preventDefault();
    if (await run(() => post('/admin/timetable', f), () => 'Class added')) load();
  };
  const remove = async (t) => { if (confirm('Delete this class?')) { await run(() => del(`/admin/timetable/${t._id}`), () => 'Deleted'); load(); } };

  return (
    <div>
      <form onSubmit={add}>
        <b>Add a class (timetable slot)</b><br />
        <select value={f.subject} onChange={set('subject')}>
          <option value="">Subject chuno</option>
          {subjects.map((s) => <option key={s._id} value={s._id}>{s.name} ({s.teacher?.name})</option>)}
        </select>{' '}
        <input list="batches" placeholder="Batch" value={f.batch} onChange={set('batch')} size="8" />
        <datalist id="batches">{batches.map((b) => <option key={b} value={b} />)}</datalist>{' '}
        <select value={f.day} onChange={set('day')}>{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select>{' '}
        <input type="time" value={f.startTime} onChange={set('startTime')} /> to <input type="time" value={f.endTime} onChange={set('endTime')} />{' '}
        <select value={f.type} onChange={set('type')}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select>{' '}
        <input placeholder="Room" value={f.room} onChange={set('room')} size="8" />{' '}
        <button>Add</button>
      </form>
      <table>
        <thead><tr><th>Day</th><th>Time</th><th>Subject</th><th>Type</th><th>Batch</th><th>Teacher</th><th>Room</th><th></th></tr></thead>
        <tbody>
          {list.map((t) => (
            <tr key={t._id}><td>{DAYS[t.day]}</td><td>{t.startTime}-{t.endTime}</td><td>{t.subject?.name}</td><td>{t.type}</td><td>{t.batch}</td><td>{t.teacher?.name}</td><td>{t.room}</td>
              <td><button className="red" onClick={() => remove(t)}>Delete</button></td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Reset({ run }) {
  const [binding, setBinding] = useState(true);
  useEffect(() => { api('/admin/settings').then((s) => setBinding(s.deviceBinding)); }, []);

  const toggle = async () => {
    const v = !binding;
    if (await run(() => post('/admin/settings', { deviceBinding: v }), () => v ? 'Device binding ON: one device = one student' : 'Device binding OFF: many students can use one device'))
      setBinding(v);
  };
  const reset = (scope, text) => { if (confirm(text)) run(() => post('/admin/reset', { scope }), (r) => r.message); };

  return (
    <div>
      <div className="card">
        <h3>Settings</h3>
        <p>Device binding (one device = one student): <span className={'tag ' + (binding ? 'ok' : 'no')}>{binding ? 'ON' : 'OFF'}</span>{' '}
          <button onClick={toggle}>{binding ? 'Turn OFF' : 'Turn ON'}</button></p>
        <small>The college WiFi (IP) check is configured with ALLOWED_IP_PREFIXES in the backend .env file.</small>
      </div>

      <div className="card">
        <h3>Reset</h3>
        <p><button onClick={() => reset('attendance', 'All sessions, attendance and challenges will be deleted. Continue?')}>Attendance reset</button>{' '}
          Sessions + attendance + challenges. Students and faces are kept.</p>
        <p><button onClick={() => reset('biometrics', 'The face and device of all students will be reset. Continue?')}>Face & device reset</button>{' '}
          All students will enroll their faces again.</p>
        <p><button className="red" onClick={() => reset('demo', 'EVERYTHING will be deleted and the class data (students, teachers, subjects, timetable) will be loaded again. Continue?')}>Reload class data</button>{' '}
          A complete fresh start. Admin accounts are kept.</p>
      </div>
    </div>
  );
}
