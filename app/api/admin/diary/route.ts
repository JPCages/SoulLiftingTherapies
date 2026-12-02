import {isAdmin} from '@/lib/auth';
import {listDiary,addDiaryBlock,deleteDiaryBlock,setBookingStatus,getBookingRequest} from '@/lib/db';
import {ukTime,ukDate} from '@/lib/diary';
import {freshaBusy} from '@/lib/fresha';

const HHMM=/^([01]\d|2[0-3]):([0-5]\d)$/;
const toMins=(t:string)=>Number(t.slice(0,2))*60+Number(t.slice(3));
async function guard(){
  if(!(await isAdmin()))return Response.json({error:'Admin sign-in required'},{status:401});
  if(!process.env.DATABASE_URL)return Response.json({error:'Database not configured'},{status:503});
  return null;
}

// Emma's diary for the coming weeks: bookings and blocked-out time.
export async function GET(request:Request){
  const no=await guard();if(no)return no;
  const days=Math.min(90,Math.max(1,Number(new URL(request.url).searchParams.get('days'))||21));
  const from=ukTime(ukDate(Date.now()),0);
  const to=from+days*86400000;
  const [entries,fresha]=await Promise.all([listDiary(from,to),freshaBusy().catch(()=>({ok:false,linked:false,events:[]}))]);
  // Fresha appointments are shown too, so Emma sees everything that blocks a time.
  const fromFresha=fresha.events.filter(e=>e.end>from&&e.start<to&&!e.uid.startsWith('slt-booking-'))
    .map((e,i)=>({kind:'fresha' as const,id:i,at:new Date(e.start).toISOString(),ends_at:new Date(e.end).toISOString(),note:e.summary||null}));
  return Response.json({entries:[...entries,...fromFresha].sort((a,b)=>a.at.localeCompare(b.at))});
}

// Block out time: a day off, a Fresha appointment, a holiday. Dates are UK dates.
export async function POST(request:Request){
  const no=await guard();if(no)return no;
  const b=await request.json().catch(()=>({})) as {date?:string;until?:string;from?:string;to?:string;allDay?:boolean;note?:string};
  const date=String(b.date||''), until=String(b.until||b.date||'');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^\d{4}-\d{2}-\d{2}$/.test(until)||until<date)return Response.json({error:'Choose the day (and the last day, for more than one).'},{status:400});
  const allDay=b.allDay===true||!b.from;
  if(!allDay&&!(HHMM.test(String(b.from))&&HHMM.test(String(b.to))&&toMins(String(b.to))>toMins(String(b.from))))return Response.json({error:'Choose a start and finish time, or tick All day.'},{status:400});
  const start=ukTime(date,allDay?0:toMins(String(b.from)));
  const end=allDay?ukTime(until,24*60):ukTime(until,toMins(String(b.to)));
  if(!allDay&&until!==date)return Response.json({error:'For more than one day, tick All day.'},{status:400});
  const id=await addDiaryBlock(new Date(start).toISOString(),new Date(end).toISOString(),String(b.note||'').trim().slice(0,120)||null);
  return Response.json({ok:true,id});
}

// Remove a block (?block=id) or cancel a booking (?booking=id), which frees the time.
export async function DELETE(request:Request){
  const no=await guard();if(no)return no;
  const q=new URL(request.url).searchParams;
  const block=Number(q.get('block')), booking=Number(q.get('booking'));
  if(Number.isInteger(block)&&block>0){await deleteDiaryBlock(block);return Response.json({ok:true})}
  if(Number.isInteger(booking)&&booking>0){
    const r=await getBookingRequest(booking);
    if(!r)return Response.json({error:'Unknown booking'},{status:404});
    await setBookingStatus(booking,'cancelled');
    return Response.json({ok:true,depositPaid:r.deposit_status==='paid'});
  }
  return Response.json({error:'Nothing to remove'},{status:400});
}
