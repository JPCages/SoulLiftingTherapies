"use client";
import { FormEvent, useEffect, useState } from "react";
import type { SiteContent } from "@/lib/site-content";
import { depositMode, depositPennies } from "@/lib/reply";
import { legalLive } from "@/lib/legal";

type Slot = { at: string; time: string; location: string };
type Day = { date: string; label: string; slots: Slot[] };
const pounds = (p: number) => '£' + (p % 100 === 0 ? String(p / 100) : (p / 100).toFixed(2));
const longDay = (date: string) => new Date(date + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });

// Book a free time there and then: treatment → salon → day → time → details.
// The times come from Emma's diary on this site (her hours, minus bookings and
// anything she has blocked out). With a card deposit the time is held while
// they pay on SumUp, and confirmed the moment the payment goes through.
export default function SlotPicker({ copy, prefill }: { copy: SiteContent; prefill: { name: string; email: string; notes: string; treatment: string } | null }) {
  const [picked, setPicked] = useState<string | null>(null);
  const service = picked ?? prefill?.treatment ?? '';
  const [where, setWhere] = useState('Either');
  const [result, setResult] = useState<{ key: string; days: Day[]; places: string[]; error?: string } | null>(null);
  const [chosenDay, setDay] = useState('');
  const [slot, setSlot] = useState<Slot | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [refresh, setRefresh] = useState(0);

  const svc = copy.categories.flatMap(c => c.services).find(s => s.name === service);
  const card = depositMode(copy) === 'card' ? depositPennies(copy) : null;
  const key = `${service}|${where}|${refresh}`;
  const days = result?.key === key ? result.days : null;
  const places = result?.places ?? [];
  const day = days?.some(d => d.date === chosenDay) ? chosenDay : days?.[0]?.date ?? '';
  const loadError = result?.key === key ? result.error : undefined;
  const choose = (f: () => void) => { f(); setSlot(null); setError(''); };

  useEffect(() => {
    if (!service) return;
    let live = true;
    fetch(`/api/diary?service=${encodeURIComponent(service)}&location=${encodeURIComponent(where)}`)
      .then(r => r.json()).then(d => { if (live) setResult({ key: `${service}|${where}|${refresh}`, days: d.days ?? [], places: d.locations ?? [], error: d.error }); })
      .catch(() => { if (live) setResult({ key: `${service}|${where}|${refresh}`, days: [], places: [], error: 'Could not load the free times. Please try again, or call Emma.' }); });
    return () => { live = false; };
  }, [service, where, refresh]);

  async function book(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (!slot || !svc) return;
    setBusy(true); setError('');
    const f = new FormData(e.currentTarget);
    const r = await fetch('/api/diary', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({
      service, location: slot.location, at: slot.at, name: f.get('name'), phone: f.get('phone'), email: f.get('email'), notes: f.get('notes'), website: f.get('website'),
    }) });
    const out = await r.json().catch(() => ({}));
    if (r.ok && out.pay) {
      // Straight on to SumUp's secure page. A real form post, so it works like the pay page button.
      const go = document.createElement('form'); go.method = 'post'; go.action = `${out.pay}/start`; document.body.appendChild(go); go.submit(); return;
    }
    if (r.ok) { setDone(true); return; }
    setError(out.error || 'Something went wrong. Please call Emma instead.'); setBusy(false);
    if (out.taken) { setSlot(null); setRefresh(n => n + 1); }
  }

  if (done && slot && svc) return <section className="slot-done">
    <p className="eyebrow">Booked</p>
    <h2>You&rsquo;re booked in.</h2>
    <p>{svc.name} on {longDay(day)} at {slot.time}, {slot.location}. A confirmation is on its way to your email.</p>
    <a className="primary" href="/services">Back to treatments</a>
  </section>;

  const today = days?.find(d => d.date === day);
  const showPlace = where === 'Either' && places.length > 1;
  return <form className="booking slot-picker" onSubmit={book}>
    <fieldset>
      <legend>1. Which treatment?</legend>
      <label className="sr-only" htmlFor="svc">Treatment</label>
      <select id="svc" required value={service} onChange={e => choose(() => setPicked(e.target.value))}>
        <option value="">Choose a treatment</option>
        {copy.categories.filter(c => c.services.length).map(c => <optgroup key={c.name} label={c.name}>
          {c.services.map(s => <option key={s.name} value={s.name}>{s.name} — {s.price} · {s.duration}</option>)}
        </optgroup>)}
      </select>
    </fieldset>

    {service && <fieldset>
      <legend>2. Where?</legend>
      <div className="time-picks">
        {['Either', ...(places.length ? places : ['Horncastle', 'Woodhall Spa'])].map(p => <button type="button" key={p} className={where === p ? 'pick selected' : 'pick'} aria-pressed={where === p} onClick={() => choose(() => setWhere(p))}>{p === 'Either' ? 'Either salon' : p}</button>)}
      </div>
    </fieldset>}

    {service && <fieldset>
      <legend>3. Choose a day and time</legend>
      {days === null && !loadError && <p className="note">Finding free times…</p>}
      {days && days.length === 0 && <p className="note">No free times online at the moment{where !== 'Either' ? ' at ' + where : ''}. Try the other salon, or send Emma a request below and she will find you a time.</p>}
      {days && days.length > 0 && <>
        <div className="day-strip" role="listbox" aria-label="Days with free times">
          {days.map(d => <button type="button" role="option" aria-selected={d.date === day} key={d.date} className={d.date === day ? 'day-chip selected' : 'day-chip'} onClick={() => choose(() => setDay(d.date))}>
            <span>{d.label.split(' ')[0]}</span><b>{d.label.split(' ')[1]}</b><small>{d.label.split(' ')[2]}</small>
          </button>)}
        </div>
        {today && <div className="slot-grid" aria-label={`Free times on ${longDay(today.date)}`}>
          {today.slots.map(s => <button type="button" key={s.at + s.location} className={slot?.at === s.at && slot.location === s.location ? 'slot selected' : 'slot'} aria-pressed={slot?.at === s.at && slot.location === s.location} onClick={() => setSlot(s)}>
            {s.time}{showPlace && <small>{s.location}</small>}
          </button>)}
        </div>}
      </>}
    </fieldset>}

    {slot && svc && <fieldset>
      <legend>4. Your details</legend>
      <p className="slot-summary"><b>{svc.name}</b><span>{longDay(day)} at {slot.time} · {slot.location}</span><span>{svc.price} · {svc.duration}</span></p>
      <div className="grid">
        <label htmlFor="sp-name">Your name<input id="sp-name" name="name" required autoComplete="name" defaultValue={prefill?.name} /></label>
        <label htmlFor="sp-phone">Mobile number<input id="sp-phone" name="phone" type="tel" required autoComplete="tel" inputMode="tel" /></label>
        <label className="wide" htmlFor="sp-email">Email<input id="sp-email" name="email" type="email" required autoComplete="email" defaultValue={prefill?.email} /></label>
      </div>
      <label htmlFor="sp-notes">Anything Emma should know? <span className="optional">(optional)</span>
        <textarea id="sp-notes" name="notes" rows={2} defaultValue={prefill?.notes} placeholder="First visit, anything she should be aware of" />
      </label>
      <label className="hp" aria-hidden="true">Leave this empty<input name="website" tabIndex={-1} autoComplete="off" /></label>
      {card && <p className="note">A {pounds(card)} deposit secures your time. It comes off the price on the day. You pay on SumUp&rsquo;s secure page, and we hold the time for 15 minutes while you do.</p>}
    </fieldset>}

    {(error || loadError) && <p className="login-error">{error || loadError}</p>}
    {slot && legalLive(copy) && <p className="note legal-note">By booking you agree to our <a href="/terms" target="_blank">terms</a>, including the cancellation policy. See how we use your details in our <a href="/privacy" target="_blank">privacy policy</a>.</p>}
    {slot && <button className="primary" disabled={busy}>{busy ? (card ? 'Taking you to payment…' : 'Booking…') : card ? `Pay ${pounds(card)} deposit and book` : 'Book this time'}</button>}
  </form>;
}
