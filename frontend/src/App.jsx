import { useState } from 'react';
import Login from './pages/Login.jsx';
import StudentHome from './pages/StudentHome.jsx';
import TeacherHome from './pages/TeacherHome.jsx';
import AdminHome from './pages/AdminHome.jsx';

export default function App() {
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('user') || 'null'));

  const onLogin = ({ token, user }) => {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
    setUser(user);
  };
  const onLogout = () => { localStorage.removeItem('token'); localStorage.removeItem('user'); setUser(null); }; // keep the deviceId

  let page;
  if (!user) page = <Login onLogin={onLogin} />;
  else if (user.role === 'student') page = <StudentHome user={user} onLogout={onLogout} />;
  else if (user.role === 'admin') page = <AdminHome user={user} onLogout={onLogout} />;
  else page = <TeacherHome user={user} onLogout={onLogout} />;

  return (
    <>
      <header className="top"><b>IKGPTU</b><small>WiFi Attendance System</small></header>
      <main>{page}</main>
    </>
  );
}
