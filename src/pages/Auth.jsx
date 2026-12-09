import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore, friendlyError } from '../store';
import { isValidPhone } from '../data';

export default function Auth() {
  const { login, signup, reset, notify } = useStore();
  const nav = useNavigate();
  const [mode, setMode] = useState('login');
  const [f, setF] = useState({ name: '', email: '', phone: '', password: '', role: 'customer' });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (mode === 'signup') {
      if (f.name.trim().length < 2) return notify('Enter your name.', 'err');
      if (!isValidPhone(f.phone)) return notify('Enter a valid Pakistani mobile number.', 'err');
    }
    setBusy(true);
    try {
      if (mode === 'login') await login(f.email.trim(), f.password);
      else await signup({ ...f, name: f.name.trim(), email: f.email.trim(), phone: f.phone.replace(/[\s-]/g, '') });
      if (mode === 'signup' && f.role === 'provider') notify('Account created. An admin must approve you before you can accept jobs.');
      nav(mode === 'signup' && f.role === 'provider' ? '/provider' : '/my-bookings');
    } catch (err) { notify(friendlyError(err), 'err'); }
    setBusy(false);
  };

  return (
    <div className="wrap pad narrow">
      <div className="tabs">
        <button className={mode === 'login' ? 'on' : ''} onClick={() => setMode('login')}>Log in</button>
        <button className={mode === 'signup' ? 'on' : ''} onClick={() => setMode('signup')}>Sign up</button>
      </div>
      <form className="card form" onSubmit={submit}>
        {mode === 'signup' && (<>
          <label className="field"><span>I am a</span>
            <select value={f.role} onChange={set('role')}><option value="customer">Customer</option><option value="provider">Service provider</option></select></label>
          <label className="field"><span>Full name</span><input value={f.name} onChange={set('name')} autoComplete="name" required /></label>
          <label className="field"><span>Phone number</span><input value={f.phone} onChange={set('phone')} inputMode="tel" placeholder="0300 1234567" required /></label>
        </>)}
        <label className="field"><span>Email</span><input type="email" value={f.email} onChange={set('email')} autoComplete="email" required /></label>
        <label className="field"><span>Password</span><input type="password" value={f.password} onChange={set('password')} minLength={6} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required /></label>
        <button className="btn orange block" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create account'}</button>
        {mode === 'login' && <button type="button" className="link" onClick={() => f.email ? reset(f.email).then(() => notify('Password reset email sent.')).catch((e) => notify(friendlyError(e), 'err')) : notify('Enter your email first.', 'err')}>Forgot password?</button>}
      </form>
    </div>
  );
}
