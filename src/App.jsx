import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Link, NavLink, Navigate } from 'react-router-dom';
import { useStore } from './store';
import { Home, Services, ServiceDetails } from './pages/Public';
import Book from './pages/Book';
import MyBookings from './pages/MyBookings';
import Auth from './pages/Auth';
import { Provider, Admin } from './pages/Dashboards';

function Nav() {
  const { user, profile, logout } = useStore();
  const loggedIn = user && !user.isAnonymous;
  const role = profile?.role;
  return (
    <header className="nav">
      <div className="wrap nav-in">
        <Link to="/" className="brand"><img src="/logo.png" alt="HomeFix" /></Link>
        <nav>
          <NavLink to="/services">Services</NavLink>
          <NavLink to="/my-bookings">My bookings</NavLink>
          {role === 'provider' && <NavLink to="/provider">Jobs</NavLink>}
          {role === 'admin' && <NavLink to="/admin">Admin</NavLink>}
        </nav>
        {loggedIn
          ? <button className="btn ghost sm" onClick={logout}>Log out</button>
          : <Link className="btn orange sm" to="/auth">Log in</Link>}
      </div>
    </header>
  );
}

function Guard({ role, children }) {
  const { ready, user, profile } = useStore();
  if (!ready) return <div className="wrap pad">Loading…</div>;
  if (!user || user.isAnonymous) return <Navigate to="/auth" replace />;
  if (!profile) return <div className="wrap pad"><h1>Account profile unavailable</h1><p>Refresh the page or <Link to="/auth">sign in again</Link>.</p></div>;
  if (profile.role !== role) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  const { init, toast } = useStore();
  useEffect(() => init(), [init]);
  return (
    <BrowserRouter>
      <Nav />
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/services" element={<Services />} />
          <Route path="/services/:id" element={<ServiceDetails />} />
          <Route path="/book" element={<Book />} />
          <Route path="/book/:id" element={<Book />} />
          <Route path="/my-bookings" element={<MyBookings />} />
          <Route path="/auth" element={<Auth />} />
          <Route path="/provider" element={<Guard role="provider"><Provider /></Guard>} />
          <Route path="/admin" element={<Guard role="admin"><Admin /></Guard>} />
          <Route path="*" element={<div className="wrap pad"><h1>Page not found</h1><Link to="/">Go home</Link></div>} />
        </Routes>
      </main>
      <footer className="foot">
        <div className="wrap">
          <strong>HomeFix</strong> · Find. Book. Relax.
          <span>Trusted home services in Karachi. Pay cash after the service.</span>
        </div>
      </footer>
      {toast && <div className={`toast ${toast.type}`} role="status">{toast.msg}</div>}
    </BrowserRouter>
  );
}
