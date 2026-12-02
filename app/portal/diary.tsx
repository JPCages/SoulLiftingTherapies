'use client';
import {useCallback,useEffect,useState} from 'react';
import type {SiteContent} from '@/lib/site-content';
import {diarySettings,LOCATIONS,WEEKDAYS,type DiaryHours} from '@/lib/diary';
import {shortTreatment} from '@/lib/reply';

type Entry={kind:'booking';id:number;at:string;name:string;phone:string;email:string|null;treatment:string;location:string;status:string;deposit_status:string|null;deposit_pennies:number|null;hold_until:string|null;source:string|null}
  |{kind:'block';id:number;at:string;ends_at:string;note:string|null}
  |{kind:'fresha';id:number;at:string;ends_at:string;note:string|null};
type FreshaState={linked:boolean;status:{at:string|null;ok:boolean;count:number;error:string|null}|null;feedUrl:string};
const ORDER=[1,2,3,4,5,6,0]; // Monday first
const clock=(iso:string)=>new Date(iso).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/London'});
const dayKey=(iso:string)=>new Date(iso).toLocaleDateString('en-CA',{timeZone:'Europe/London'});
const dayName=(key:string)=>new Date(key+'T12:00:00Z').toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'});
const pounds=(p:number)=>'£'+(p%100===0?String(p/100):(p/100).toFixed(2));
const todayKey=()=>dayKey(new Date().toISOString());

// Emma's diary on the website. Her working hours decide which times customers
// can book online; bookings and anything she blocks out are taken away from them.
export default function Diary({content,setContent}:{content:SiteContent;setContent:(f:(c:SiteContent)=>SiteContent)=>void}){
  const s=diarySettings(content);
  const hours=content.diaryHours??[];
  const setHours=(h:DiaryHours[])=>setContent(c=>({...c,diaryHours:h}));
  const on=content.bookingMode==='diary';

  const [entries,setEntries]=useState<Entry[]|null>(null);
  const [msg,setMsg]=useState('');
  const [block,setBlock]=useState({date:todayKey(),until:'',from:'09:00',to:'17:00',allDay:true,note:''});
  const load=useCallback(()=>{fetch('/api/admin/diary?days=28').then(r=>r.json()).then(d=>setEntries(d.entries??[])).catch(()=>setEntries([]))},[]);
  useEffect(()=>{load()},[load]);

  // Fresha link: its appointments block times here; website bookings show in Fresha.
  const [fresha,setFresha]=useState<FreshaState|null>(null);
  const [freshaUrl,setFreshaUrl]=useState('');
  const [freshaMsg,setFreshaMsg]=useState('');
  const loadFresha=useCallback(()=>{fetch('/api/admin/fresha').then(r=>r.json()).then(d=>d&&!d.error&&setFresha(d)).catch(()=>{})},[]);
  useEffect(()=>{loadFresha()},[loadFresha]);
  async function freshaCall(method:string,body?:object,done?:string){
    setFreshaMsg('Working…');
    const r=await fetch('/api/admin/fresha',{method,headers:{'content-type':'application/json'},body:body?JSON.stringify(body):undefined});
    const d=await r.json().catch(()=>({}));
    if(!r.ok){setFreshaMsg(d.error||'Could not do that');return}
    setFreshaMsg(done??'');setFreshaUrl('');loadFresha();load();
  }
  async function copyFeed(){try{await navigator.clipboard.writeText(fresha?.feedUrl??'');setFreshaMsg('Link copied. Now paste it into Fresha.')}catch{setFreshaMsg('Select the link and copy it.')}}

  async function addBlock(){
    setMsg('Saving…');
    const r=await fetch('/api/admin/diary',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...block,until:block.until||block.date,from:block.allDay?undefined:block.from,to:block.allDay?undefined:block.to})});
    const d=await r.json().catch(()=>({}));
    setMsg(r.ok?'Blocked out. Customers can no longer book that time.':d.error||'Could not save');
    if(r.ok){setBlock(b=>({...b,note:'',until:''}));load()}
  }
  async function remove(e:Entry){
    if(e.kind==='booking'&&!confirm(`Cancel ${e.name}'s booking on ${dayName(dayKey(e.at))} at ${clock(e.at)}? The time becomes free to book again. Let them know yourself.${e.deposit_status==='paid'?' Their deposit was paid, so refund it in SumUp if needed.':''}`))return;
    const r=await fetch(`/api/admin/diary?${e.kind==='block'?'block':'booking'}=${e.id}`,{method:'DELETE'});
    setMsg(r.ok?(e.kind==='block'?'Removed. That time is free again.':'Booking cancelled. That time is free again.'):'Could not change that');
    if(r.ok)load();
  }

  const byDay=new Map<string,Entry[]>();
  for(const e of entries??[]){const k=dayKey(e.at);byDay.set(k,[...(byDay.get(k)??[]),e])}

  return <>
    <div className="admin-card admin-fields"><h2 className="wide">Online booking</h2>
      <label className="wide toggle"><input type="checkbox" checked={on} onChange={e=>setContent(c=>({...c,bookingMode:e.target.checked?'diary':'request'}))}/> Let customers choose a free time and book it themselves</label>
      <p className="hint wide">{on?'Customers see the free times below on your booking page and book straight away. Your request form stays there for anyone who cannot find a time.':'Switched off: customers send you a request and you reply with a time.'} Changes here go live when you press <b>Save &amp; publish</b>.</p>
      {on&&hours.length===0&&<p className="hint wide alert-off">Add your working hours below, or there will be no times to book.</p>}
    </div>

    <div className="admin-card"><h2>Your working hours</h2>
      <p className="hint">The times you are working, and at which salon. Customers can book any free time inside these hours.</p>
      <div className="diary-hours">{ORDER.map(day=>{const rows=hours.map((h,i)=>({h,i})).filter(x=>x.h.day===day);return <div className="diary-day" key={day}>
        <b>{WEEKDAYS[day]}</b>
        <div className="diary-day-rows">
          {rows.length===0&&<span className="muted">Not working</span>}
          {rows.map(({h,i})=><div className="diary-row" key={i}>
            <select aria-label="Salon" value={h.location} onChange={e=>setHours(hours.map((x,j)=>j===i?{...x,location:e.target.value}:x))}>{LOCATIONS.map(l=><option key={l}>{l}</option>)}</select>
            <input aria-label="From" type="time" step={900} value={h.start} onChange={e=>setHours(hours.map((x,j)=>j===i?{...x,start:e.target.value}:x))}/>
            <span>to</span>
            <input aria-label="Until" type="time" step={900} value={h.end} onChange={e=>setHours(hours.map((x,j)=>j===i?{...x,end:e.target.value}:x))}/>
            <button type="button" className="img-btn ghost" onClick={()=>setHours(hours.filter((_,j)=>j!==i))}>Remove</button>
            {h.start>=h.end&&<span className="alert-off">Finish after you start</span>}
          </div>)}
          <button type="button" className="add-treatment" onClick={()=>setHours([...hours,{day,location:rows.at(-1)?.h.location??LOCATIONS[0],start:rows.at(-1)?.h.end??'09:00',end:'17:00'}])}>＋ Add hours</button>
        </div>
      </div>})}</div>
    </div>

    <div className="admin-card admin-fields"><h2 className="wide">Booking rules</h2>
      <label>Gap between clients (minutes)<input type="number" min={0} max={120} step={5} value={s.gapMins} onChange={e=>setContent(c=>({...c,diaryGapMins:Number(e.target.value)}))}/></label>
      <label>Start times every<select value={s.stepMins} onChange={e=>setContent(c=>({...c,diaryStepMins:Number(e.target.value)}))}><option value={15}>15 minutes</option><option value={30}>30 minutes</option><option value={60}>hour</option></select></label>
      <label>Earliest booking (hours from now)<input type="number" min={0} max={168} value={s.noticeHours} onChange={e=>setContent(c=>({...c,diaryNoticeHours:Number(e.target.value)}))}/></label>
      <label>Take bookings up to (days ahead)<input type="number" min={1} max={180} value={s.aheadDays} onChange={e=>setContent(c=>({...c,diaryAheadDays:Number(e.target.value)}))}/></label>
      <p className="hint wide">Each treatment takes the length set in your treatment list. With a card deposit, a time is held for {s.holdMins} minutes while the customer pays, and is confirmed the moment they do.</p>
    </div>

    <div className="admin-card fresha-link"><h2>Link your Fresha diary</h2>
      <p className="hint">While you still use Fresha, link the two diaries so nobody can book over a Fresha appointment. It uses Fresha&rsquo;s own calendar links, so you set it up once.</p>
      <h3>1. Fresha appointments block times here</h3>
      {fresha?.linked
        ?<p className={fresha.status?.ok===false?'hint alert-off':'hint'}>{fresha.status?.ok===false?<>Linked, but Fresha could not be read{fresha.status.at?` at ${clock(fresha.status.at)}`:''}: {fresha.status.error}. It keeps trying. If Fresha can&rsquo;t be read for two hours, online times pause until it can, so nobody books over a Fresha appointment.</>:<>Linked. {fresha.status?.count??0} Fresha appointment{fresha.status?.count===1?'':'s'} read{fresha.status?.at?` at ${clock(fresha.status.at)}`:''}. It checks again every few minutes.</>}</p>
        :<ol className="money-steps"><li>In Fresha, click your profile picture (top right), then <b>My profile</b> → <b>Workspaces</b> → <b>Manage</b>.</li><li>Under <b>Linked calendars</b>, click <b>Link a calendar</b> → <b>Other Calendars</b> → <b>Export events to calendar</b>.</li><li>Copy the calendar link Fresha shows you and paste it here.</li></ol>}
      {!fresha?.linked&&<div className="alert-actions"><input aria-label="Fresha calendar link" placeholder="Paste the link from Fresha" value={freshaUrl} onChange={e=>setFreshaUrl(e.target.value)}/><button type="button" className="img-btn" disabled={!freshaUrl.trim()} onClick={()=>freshaCall('PUT',{url:freshaUrl},'Linked. Fresha appointments now block those times on your booking page.')}>Link Fresha</button></div>}
      {fresha?.linked&&<div className="alert-actions"><button type="button" className="img-btn ghost" onClick={()=>freshaCall('PUT',{check:true},'Checked.')}>Check now</button><button type="button" className="img-btn ghost" onClick={()=>confirm('Unlink Fresha? Fresha appointments will no longer block times here.')&&freshaCall('DELETE',undefined,'Unlinked.')}>Unlink</button></div>}
      <h3>2. Website bookings show in Fresha</h3>
      <ol className="money-steps"><li>Copy this private link: <span className="feed-url">{fresha?.feedUrl??'…'}</span> <button type="button" className="img-btn ghost" onClick={copyFeed}>Copy</button></li><li>In Fresha, go to <b>Linked calendars</b> → <b>Link a calendar</b> → <b>Other Calendars</b>, choose to <b>import</b> events, and paste the link.</li><li>Website bookings then appear in Fresha as blocked time. Fresha decides how often it checks, so allow a little while.</li></ol>
      <p className="hint">Keep this link private: it shows booking times, treatments and first names. <button type="button" className="text-link" onClick={()=>confirm('Make a new link? The old one stops working, so you will need to paste the new one into Fresha.')&&freshaCall('POST',undefined,'New link made. Paste it into Fresha again.')}>Make a new link</button></p>
      {freshaMsg&&<p className="cust-msg">{freshaMsg}</p>}
    </div>

    <div className="admin-card admin-fields"><h2 className="wide">Block out time</h2>
      <p className="hint wide">Days off, holidays, or anything booked elsewhere (for example in Fresha). Customers cannot book these times. This saves straight away.</p>
      <label>Day<input type="date" value={block.date} onChange={e=>setBlock(b=>({...b,date:e.target.value}))}/></label>
      {block.allDay&&<label>Last day <span className="optional">(for more than one)</span><input type="date" value={block.until} min={block.date} onChange={e=>setBlock(b=>({...b,until:e.target.value}))}/></label>}
      {!block.allDay&&<><label>From<input type="time" step={900} value={block.from} onChange={e=>setBlock(b=>({...b,from:e.target.value}))}/></label><label>Until<input type="time" step={900} value={block.to} onChange={e=>setBlock(b=>({...b,to:e.target.value}))}/></label></>}
      <label className="wide toggle"><input type="checkbox" checked={block.allDay} onChange={e=>setBlock(b=>({...b,allDay:e.target.checked}))}/> All day</label>
      <label className="wide">Note <span className="optional">(only you see this)</span><input value={block.note} maxLength={120} placeholder="e.g. Holiday, or Fresha booking" onChange={e=>setBlock(b=>({...b,note:e.target.value}))}/></label>
      <div className="alert-actions wide"><button type="button" className="img-btn" onClick={addBlock}>Block out</button><span className="cust-msg">{msg}</span></div>
    </div>

    <div className="admin-card"><h2>Your diary</h2>
      <p className="hint">The next four weeks: bookings and time you have blocked out. Bookings you make from a request (Book them in) show here too.</p>
      {entries===null?<p className="muted">Loading…</p>:byDay.size===0?<p className="muted">Nothing booked or blocked out yet.</p>:
      <div className="diary-list">{[...byDay.entries()].map(([k,list])=><section key={k}><h3>{dayName(k)}</h3><ul>{list.map(e=>e.kind==='fresha'
        ?<li key={'f'+e.id+e.at} className="diary-block diary-fresha"><span className="diary-time">{dayKey(e.ends_at)!==k||clock(e.at)==='00:00'?'All day':`${clock(e.at)}–${clock(e.ends_at)}`}</span><span><b>Fresha</b>{e.note&&<small>{e.note}</small>}</span><span/></li>
        :e.kind==='block'
        ?<li key={'b'+e.id} className="diary-block"><span className="diary-time">{dayKey(e.ends_at)!==k||clock(e.at)==='00:00'?'All day':`${clock(e.at)}–${clock(e.ends_at)}`}</span><span><b>Blocked out</b>{e.note&&<small>{e.note}</small>}</span><button type="button" className="img-btn ghost" onClick={()=>remove(e)}>Remove</button></li>
        :<li key={'k'+e.id} className={e.status==='held'?'diary-held':''}><span className="diary-time">{clock(e.at)}</span><span><b>{e.name}</b><small>{shortTreatment(e.treatment)} · {e.location}{e.source==='online'?' · booked online':''}</small>
          {e.status==='held'&&<small className="status-due">Paying now, held until {e.hold_until?clock(e.hold_until):''}</small>}
          {e.status!=='held'&&e.deposit_status==='paid'&&<small className="status-paid">Deposit paid{e.deposit_pennies?' '+pounds(e.deposit_pennies):''}</small>}
          {e.status!=='held'&&e.deposit_status==='due'&&<small className="status-due">Deposit due</small>}</span>
          <span className="diary-acts"><a className="img-btn ghost" href={'tel:'+e.phone.replace(/\s/g,'')}>Call</a>{e.status!=='held'&&<button type="button" className="img-btn ghost" onClick={()=>remove(e)}>Cancel</button>}</span></li>)}</ul></section>)}</div>}
    </div>
  </>;
}
