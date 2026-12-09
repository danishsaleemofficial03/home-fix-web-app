import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useStore, friendlyError } from '../store';
import { AREAS, SLOTS, isValidPhone, today } from '../data';

function Field({ error, label, children }) {
  return (
    <label className={`field ${error ? 'bad' : ''}`}>
      <span>{label}</span>
      {children}
      {error && <em>{error}</em>}
    </label>
  );
}

export default function Book() {
  const { id } = useParams();
  const { services, user, profile, createBooking, notify } = useStore();
  const guest = !user || user.isAnonymous;
  const [f, setF] = useState({ serviceId: id || '', name: '', phone: '', area: '', address: '', date: '', slot: '', problem: '' });
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  const [doneId, setDoneId] = useState(null);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));

  useEffect(() => {
    if (profile) setF((p) => ({ ...p, name: p.name || profile.name || '', phone: p.phone || profile.phone || '' }));
  }, [profile]);

  const validate = () => {
    const e = {};
    if (!f.serviceId) e.serviceId = 'Choose a service.';
    if (f.name.trim().length < 2) e.name = 'Enter your name.';
    if (!f.phone.trim()) e.phone = 'Phone number is required.';
    else if (!isValidPhone(f.phone)) e.phone = 'Enter a valid Pakistani mobile number, e.g. 0300 1234567.';
    if (!f.area) e.area = 'Select your area.';
    if (f.address.trim().length < 10) e.address = 'Location is required. Add house/flat number, street and landmark.';
    if (!f.date) e.date = 'Pick a date.'; else if (f.date < today()) e.date = 'Date cannot be in the past.';
    if (!f.slot) e.slot = 'Pick a time slot.';
    if (f.problem.trim().length < 10) e.problem = 'Describe the problem in at least 10 characters.';
    setErr(e);
    return !Object.keys(e).length;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    if (!validate()) return notify('Please fix the highlighted fields.', 'err');
    setBusy(true);
    try {
      const service = services.find((s) => s.id === f.serviceId);
      setDoneId(await createBooking({ ...f, name: f.name.trim(), phone: f.phone.replace(/[\s-]/g, ''), address: f.address.trim(), problem: f.problem.trim(), service }));
    } catch (e) { notify(friendlyError(e), 'err'); }
    setBusy(false);
  };

  if (doneId) return (
    <div className="wrap pad narrow">
      <div className="card center">
        <h1>Booking received</h1>
        <p>Your booking <b>#{doneId.slice(0, 6).toUpperCase()}</b> is <span className="pill Pending">Pending</span>. A provider will confirm it soon.</p>
        {guest && <p className="note">You booked as a guest. <Link to="/auth">Create an account</Link> to keep your bookings on any device.</p>}
        <Link className="btn orange" to="/my-bookings">View my bookings</Link>
      </div>
    </div>
  );

  return (
    <div className="wrap pad narrow">
      <h1>Book a service</h1>
      <p className="muted">{guest ? 'No login needed. ' : ''}Your phone number and address are shared with a provider only after they accept your booking.</p>
      <form className="card form" onSubmit={submit} noValidate>
        <Field error={err.serviceId} label="Service">
          <select value={f.serviceId} onChange={set('serviceId')}>
            <option value="">Select a service</option>
            {services.map((s) => <option key={s.id} value={s.id}>{s.name} – from PKR {s.price}</option>)}
          </select>
        </Field>
        <div className="two">
          <Field error={err.name} label="Your name"><input value={f.name} onChange={set('name')} autoComplete="name" /></Field>
          <Field error={err.phone} label="Phone number *"><input value={f.phone} onChange={set('phone')} inputMode="tel" placeholder="0300 1234567" autoComplete="tel" /></Field>
        </div>
        <div className="two">
          <Field error={err.area} label="Area *">
            <select value={f.area} onChange={set('area')}><option value="">Select area</option>{AREAS.map((a) => <option key={a}>{a}</option>)}</select>
          </Field>
          <Field error={err.date} label="Date *"><input type="date" min={today()} value={f.date} onChange={set('date')} /></Field>
        </div>
        <Field error={err.address} label="Full location / address *">
          <textarea rows="2" value={f.address} onChange={set('address')} placeholder="Flat 4, Block 7, near Aladin Park" />
        </Field>
        <Field error={err.slot} label="Time slot *">
          <select value={f.slot} onChange={set('slot')}><option value="">Select a time slot</option>{SLOTS.map((s) => <option key={s}>{s}</option>)}</select>
        </Field>
        <Field error={err.problem} label="What is the problem?">
          <textarea rows="3" value={f.problem} onChange={set('problem')} placeholder="Leaking tap in kitchen" />
        </Field>
        <button className="btn orange block" disabled={busy}>{busy ? 'Booking…' : 'Confirm booking'}</button>
      </form>
    </div>
  );
}
