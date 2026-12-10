import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore, friendlyError } from '../store';
import { STATUSES } from '../data';

function Rate({ b }) {
  const { reviewBooking, notify } = useStore();
  const [r, setR] = useState(5);
  const [t, setT] = useState('');
  if (b.rating) return <p className="stars">{'★'.repeat(b.rating)}{'☆'.repeat(5 - b.rating)} <span className="muted">{b.review}</span></p>;
  return (
    <div className="rate">
      <select value={r} onChange={(e) => setR(+e.target.value)} aria-label="Rating">{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} ★</option>)}</select>
      <input value={t} onChange={(e) => setT(e.target.value)} placeholder="Short review" maxLength={200} />
      <button className="btn navy sm" onClick={() => reviewBooking(b.id, r, t.trim()).then(() => notify('Thanks for your review.')).catch((e) => notify(friendlyError(e), 'err'))}>Submit</button>
    </div>
  );
}

export default function MyBookings() {
  const { ready, user, bookings, loadMyBookings, cancelBooking, notify } = useStore();
  const [tab, setTab] = useState('All');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (ready) loadMyBookings()
      .catch((error) => notify(friendlyError(error), 'err'))
      .finally(() => setLoading(false));
  }, [ready, user, loadMyBookings, notify]);
  const list = bookings.filter((b) => tab === 'All' || b.status === tab);
  const guest = user?.isAnonymous;
  return (
    <div className="wrap pad">
      <div className="row"><h1>My bookings</h1><Link className="btn orange sm" to="/book">Book a service</Link></div>
      {guest && <p className="note">You’re viewing guest bookings from this device. <Link to="/auth">Create an account</Link> to keep them safe.</p>}
      <div className="chips">{['All', ...STATUSES].map((s) => <button key={s} className={`chip ${tab === s ? 'on' : ''}`} onClick={() => setTab(s)}>{s}</button>)}</div>
      {loading ? <p>Loading…</p> : !list.length ? <p className="empty">No bookings here yet. <Link to="/services">Browse services</Link></p> : list.map((b) => (
        <article key={b.id} className="card booking">
          <div className="row">
            <div><h3>{b.serviceName}</h3><p className="muted">#{b.id.slice(0, 6).toUpperCase()} · {b.date} · {b.slot} · {b.area}</p></div>
            <span className={`pill ${b.status}`}>{b.status}</span>
          </div>
          <p>{b.problem}</p>
          {b.providerName && <p className="muted">Provider: {b.providerName}</p>}
          {b.status === 'Pending' && <button className="btn ghost sm" onClick={() => window.confirm('Cancel this booking?') && cancelBooking(b.id).then(() => notify('Booking cancelled.')).catch((e) => notify(friendlyError(e), 'err'))}>Cancel booking</button>}
          {b.status === 'Completed' && <Rate b={b} />}
        </article>
      ))}
    </div>
  );
}
