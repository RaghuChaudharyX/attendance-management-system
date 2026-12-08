import { useState } from 'react';
import { api } from '../api.js';

export default function Login({ onLogin }) {
  const [f, setF] = useState({ id: '', password: '' });
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    try { onLogin(await api('/auth/login', { method: 'POST', body: f })); }
    catch (e) { setErr(e.message); }
  };

  return (
    <form className="login" onSubmit={submit}>
      <h2>Login</h2>
      <input placeholder="Roll number or email" value={f.id} onChange={set('id')} autoCapitalize="none" /><br />
      <input type="password" placeholder="Password" value={f.password} onChange={set('password')} /><br />
      <button>Login</button>
      {err && <p style={{ color: 'red' }}>{err}</p>}
    </form>
  );
}
