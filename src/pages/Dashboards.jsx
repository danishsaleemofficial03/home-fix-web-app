import { useEffect, useState } from 'react';
import { useStore, friendlyError } from '../store';

function useRun() {
  const notify = useStore((s) => s.notify);
  return (p, ok) => p.then(() => ok && notify(ok)).catch((e) => notify(friendlyError(e), 'err'));
}

function Contact({ id }) {
  const getContact = useStore((s) => s.getContact);
  const notify = useStore((s) => s.notify);
  const [c, setC] = useState(null);
  useEffect(() => {
    getContact(id).then(setC).catch((error) => notify(friendlyError(error), 'err'));
  }, [id, getContact, notify]);
  return c ? <p className="note">📞 {c.phone} · 📍 {c.address}</p> : null;
}

export function Provider() {
  const { profile, jobs, loadJobs, acceptJob, completeJob, releaseJob } = useStore();
  const notify = useStore((s) => s.notify);
  const run = useRun();
  useEffect(() => {
    if (profile?.approved) loadJobs().catch((error) => notify(friendlyError(error), 'err'));
  }, [profile, loadJobs, notify]);
  if (!profile.approved) return <div className="wrap pad narrow"><div className="card"><h1>Waiting for approval</h1><p>An admin is checking your account. You’ll see new job requests here once you’re approved.</p></div></div>;
  const active = jobs.mine.filter((j) => j.status === 'Confirmed');
  const done = jobs.mine.filter((j) => j.status === 'Completed');
  const rated = done.filter((j) => j.rating);
  const avg = rated.length ? (rated.reduce((a, j) => a + j.rating, 0) / rated.length).toFixed(1) : '–';
  return (
    <div className="wrap pad">
      <h1>Hello, {profile.name}</h1>
      <div className="stats"><div><b>{jobs.open.length}</b>New requests</div><div><b>{active.length}</b>Active jobs</div><div><b>{done.length}</b>Completed</div><div><b>{avg}</b>Avg rating</div></div>
      <h2>New requests</h2>
      {!jobs.open.length && <p className="empty">No new requests right now.</p>}
      {jobs.open.map((j) => (
        <article key={j.id} className="card booking"><div className="row"><div><h3>{j.serviceName}</h3><p className="muted">{j.date} · {j.slot} · {j.area}</p></div>
          <button className="btn orange sm" onClick={() => run(acceptJob(j.id), 'Job accepted. Customer contact is now visible.')}>Accept</button></div><p>{j.problem}</p></article>
      ))}
      <h2>Active jobs</h2>
      {!active.length && <p className="empty">Accepted jobs appear here.</p>}
      {active.map((j) => (
        <article key={j.id} className="card booking"><div className="row"><div><h3>{j.serviceName}</h3><p className="muted">{j.customerName} · {j.date} · {j.slot}</p></div><span className="pill Confirmed">Confirmed</span></div>
          <p>{j.problem}</p><Contact id={j.id} />
          <div className="row gap"><button className="btn navy sm" onClick={() => run(completeJob(j.id), 'Marked as completed.')}>Mark completed</button>
            <button className="btn ghost sm" onClick={() => window.confirm('Release this job back to the pool?') && run(releaseJob(j.id), 'Job released.')}>Reject / release</button></div></article>
      ))}
      {rated.length > 0 && <><h2>Reviews</h2>{rated.map((j) => <p key={j.id} className="card stars">{'★'.repeat(j.rating)} <span className="muted">{j.review || 'No comment'}</span></p>)}</>}
    </div>
  );
}

export function Admin() {
  const { admin, loadAdmin, setApproved, addService, seedServices, services } = useStore();
  const notify = useStore((s) => s.notify);
  const run = useRun();
  const [s, setS] = useState({ name: '', category: 'Plumbing', description: '', price: '', icon: 'wrench' });
  useEffect(() => { loadAdmin().catch((error) => notify(friendlyError(error), 'err')); }, [loadAdmin, notify]);
  const providers = admin.users.filter((u) => u.role === 'provider');
  return (
    <div className="wrap pad">
      <h1>Admin</h1>
      <div className="stats"><div><b>{admin.bookings.length}</b>Bookings</div><div><b>{admin.users.length}</b>Users</div><div><b>{providers.filter((p) => p.approved).length}</b>Providers</div><div><b>{providers.filter((p) => !p.approved).length}</b>Awaiting approval</div></div>
      <h2>Providers</h2>
      {!providers.length && <p className="empty">No providers have signed up yet.</p>}
      {providers.map((p) => (
        <div key={p.id} className="card row"><div><b>{p.name}</b><p className="muted">{p.email} · {p.phone}</p></div>
          <button className={`btn sm ${p.approved ? 'ghost' : 'orange'}`} onClick={() => run(setApproved(p.id, !p.approved), p.approved ? 'Provider suspended.' : 'Provider approved.')}>{p.approved ? 'Suspend' : 'Approve'}</button></div>
      ))}
      <h2>Services</h2>
      <form className="card form" onSubmit={(e) => { e.preventDefault(); run(addService({ ...s, price: +s.price }), 'Service added.'); setS({ ...s, name: '', description: '', price: '' }); }}>
        <div className="two"><label className="field"><span>Name</span><input required value={s.name} onChange={(e) => setS({ ...s, name: e.target.value })} /></label>
          <label className="field"><span>Starting price (PKR)</span><input required type="number" min="0" value={s.price} onChange={(e) => setS({ ...s, price: e.target.value })} /></label></div>
        <div className="two"><label className="field"><span>Category</span><select value={s.category} onChange={(e) => setS({ ...s, category: e.target.value })}>{['Plumbing', 'Electrical', 'AC', 'Cleaning'].map((c) => <option key={c}>{c}</option>)}</select></label>
          <label className="field"><span>Icon</span><select value={s.icon} onChange={(e) => setS({ ...s, icon: e.target.value })}>{['wrench', 'zap', 'snow', 'sparkles'].map((c) => <option key={c}>{c}</option>)}</select></label></div>
        <label className="field"><span>Description</span><input required value={s.description} onChange={(e) => setS({ ...s, description: e.target.value })} /></label>
        <div className="row gap"><button className="btn orange sm">Add service</button>
          <button type="button" className="btn ghost sm" onClick={() => run(seedServices(), 'Default services saved to Firestore.')}>Save default services to Firestore</button></div>
      </form>
      <p className="muted">{services.length} services live.</p>
      <h2>Recent bookings</h2>
      <div className="tablewrap"><table><thead><tr><th>Service</th><th>Customer</th><th>Date</th><th>Area</th><th>Status</th></tr></thead>
        <tbody>{admin.bookings.slice(0, 30).map((b) => <tr key={b.id}><td>{b.serviceName}</td><td>{b.customerName}{b.guest ? ' (guest)' : ''}</td><td>{b.date}</td><td>{b.area}</td><td><span className={`pill ${b.status}`}>{b.status}</span></td></tr>)}</tbody></table></div>
    </div>
  );
}
