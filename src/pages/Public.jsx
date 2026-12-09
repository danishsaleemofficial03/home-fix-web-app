import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Wrench, Zap, Snowflake, Sparkles, Search, ShieldCheck, Clock, Star, MapPin } from 'lucide-react';
import { useStore } from '../store';
import { CATEGORIES } from '../data';

const ICONS = { wrench: Wrench, zap: Zap, snow: Snowflake, sparkles: Sparkles };
export const Icon = ({ name, size = 28 }) => { const I = ICONS[name] || Wrench; return <I size={size} />; };

export function ServiceCard({ s }) {
  return (
    <Link to={`/services/${s.id}`} className="svc">
      <span className="svc-ic"><Icon name={s.icon} /></span>
      <h3>{s.name}</h3>
      <p>{s.description}</p>
      <b>From PKR {Number(s.price).toLocaleString()}</b>
    </Link>
  );
}

export function Home() {
  const services = useStore((s) => s.services);
  const nav = useNavigate();
  const [q, setQ] = useState('');
  return (
    <>
      <section className="hero">
        <div className="wrap hero-in">
          <div>
            <h1>A leaking tap shouldn’t take your whole evening.</h1>
            <p className="lead">Book a verified plumber, electrician, AC technician or cleaner anywhere in Karachi. See the starting price first. No calls, no haggling.</p>
            <form className="search" onSubmit={(e) => { e.preventDefault(); nav(`/services?q=${encodeURIComponent(q)}`); }}>
              <Search size={18} />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="What needs fixing? e.g. AC not cooling" aria-label="Search services" />
              <button className="btn orange">Search</button>
            </form>
            <p className="hint">No account needed to book. Just your phone number and location.</p>
          </div>
          <div className="ticket" aria-hidden="true">
            <small>Sunday, 7:40 PM</small>
            <h4>Kitchen tap leaking</h4>
            <p><MapPin size={14} /> Gulshan-e-Iqbal · Tomorrow, 4–6 PM</p>
            <ol className="track">
              <li className="done">Pending</li><li className="done">Confirmed</li><li>Completed</li>
            </ol>
            <b>From PKR 500 · pay after the visit</b>
          </div>
        </div>
      </section>

      <section className="wrap pad">
        <h2>Choose a service</h2>
        <div className="grid">{services.map((s) => <ServiceCard key={s.id} s={s} />)}</div>
      </section>

      <section className="band">
        <div className="wrap trio">
          <div><ShieldCheck /><h3>Approved providers</h3><p>Every provider is checked by our team before they see a single job.</p></div>
          <div><Clock /><h3>Pick your own slot</h3><p>Choose the date and a two-hour window that suits you.</p></div>
          <div><Star /><h3>Ratings you can trust</h3><p>Only customers with a completed job can rate the work.</p></div>
        </div>
      </section>
    </>
  );
}

export function Services() {
  const services = useStore((s) => s.services);
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const [cat, setCat] = useState('All');
  const list = services.filter((s) =>
    (cat === 'All' || s.category === cat) &&
    `${s.name} ${s.description} ${s.category}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="wrap pad">
      <h1>Our services</h1>
      <div className="filters">
        <div className="search small"><Search size={16} />
          <input value={q} onChange={(e) => setParams(e.target.value ? { q: e.target.value } : {})} placeholder="Search services" aria-label="Search services" />
        </div>
        <div className="chips">
          {CATEGORIES.map((c) => <button key={c} className={`chip ${cat === c ? 'on' : ''}`} onClick={() => setCat(c)}>{c}</button>)}
        </div>
      </div>
      {list.length ? <div className="grid">{list.map((s) => <ServiceCard key={s.id} s={s} />)}</div>
        : <p className="empty">Nothing matches “{q}”. Try a different word or clear the filter.</p>}
    </div>
  );
}

export function ServiceDetails() {
  const { id } = useParams();
  const s = useStore((st) => st.services.find((x) => x.id === id));
  if (!s) return <div className="wrap pad"><h1>Service not found</h1><Link to="/services">Back to services</Link></div>;
  return (
    <div className="wrap pad detail">
      <div>
        <span className="svc-ic big"><Icon name={s.icon} size={40} /></span>
        <h1>{s.name}</h1>
        <p className="lead dark">{s.description}</p>
        <ul className="ticks">
          <li>Approved Karachi providers</li><li>Starting price shown before you book</li>
          <li>Phone and address shared only after a provider accepts</li><li>Pay cash after the work is done</li>
        </ul>
      </div>
      <aside className="card">
        <small>Starting from</small>
        <div className="price">PKR {Number(s.price).toLocaleString()}</div>
        <p className="muted">Final price depends on the job and is agreed with the provider.</p>
        <Link className="btn orange block" to={`/book/${s.id}`}>Book {s.name}</Link>
      </aside>
    </div>
  );
}
