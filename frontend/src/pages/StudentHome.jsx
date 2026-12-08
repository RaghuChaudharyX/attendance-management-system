import { useEffect, useState } from 'react';
import { api } from '../api.js';
import LivenessCapture from '../components/LivenessCapture.jsx';
import EnrollFace from './EnrollFace.jsx';

export default function StudentHome({ user, onLogout }) {
  const [sessions, setSessions] = useState([]);
  const [enrolled, setEnrolled] = useState(null);
  const [mode, setMode] = useState(null); // null | 'enroll' | sessionId
  const [msg, setMsg] = useState('');

  const load = () => api('/sessions/today').then(setSessions).catch((e) => setMsg(e.message));
  const loadMe = () => api('/auth/me').then((u) => setEnrolled(u.faceEnrolled));

  useEffect(() => { loadMe(); load(); const t = setInterval(load, 15000); return () => clearInterval(t); }, []);

  if (mode === 'enroll')
    return <EnrollFace onCancel={() => setMode(null)} onDone={() => { setMode(null); setEnrolled(true); setMsg('Face enrolled'); }} />;
  if (mode)
    return <LivenessCapture sessionId={mode} onCancel={() => setMode(null)}
      onDone={() => { setMode(null); setMsg('Attendance marked'); load(); }} />;

  return (
    <div>
      <h2>{user.name} ({user.batch}) <button className="ghost" onClick={onLogout}>Logout</button></h2>

      {enrolled === false && <div className="card">Enroll your face first: <button onClick={() => setMode('enroll')}>Face enroll</button></div>}

      <h3>Today's classes</h3>
      {sessions.length === 0 && <p>No session right now</p>}
      {sessions.map((s) => {
        const open = s.status === 'active' && new Date(s.expiresAt) > new Date();
        return (
          <div className="row" key={s._id}>
            <b>{s.subject?.name}</b>
            {s.type && <span className="tag">{s.type}</span>}
            {s.room && <span>{s.room}</span>}
            <span className="tag">{s.status}</span>
            <span>till {new Date(s.expiresAt).toLocaleTimeString()}</span>
            <span className={'tag ' + (s.myStatus === 'present' ? 'ok' : s.myStatus === 'absent' ? 'no' : '')}>{s.myStatus || 'not marked'}</span>
            {open && !s.myStatus && enrolled && <button onClick={() => setMode(s._id)}>Mark attendance</button>}
          </div>
        );
      })}
      {msg && <p className="msg">{msg}</p>}
    </div>
  );
}
