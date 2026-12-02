import {listDiary,readSiteContent} from '@/lib/db';
import {feedTokenMatches} from '@/lib/fresha';
import {buildIcs} from '@/lib/ics';
import {durationFromTreatment} from '@/lib/diary';
import {shortTreatment} from '@/lib/reply';

export const dynamic='force-dynamic';

// Emma's website bookings as a calendar link, for Fresha's "Import" (or any
// calendar app). Private: the link carries a long random token Emma can replace.
export async function GET(_req:Request,{params}:{params:Promise<{token:string}>}){
  const {token}=await params;
  const clean=token.replace(/\.ics$/,'');
  if(!process.env.DATABASE_URL||!/^[A-Za-z0-9_-]{20,64}$/.test(clean)||!(await feedTokenMatches(clean)))return new Response('Not found',{status:404});
  const now=Date.now();
  const [entries,c]=await Promise.all([listDiary(now-7*86400000,now+200*86400000),readSiteContent()]);
  const events=entries.flatMap(e=>e.kind==='booking'&&e.status==='confirmed'?[{
    uid:`slt-booking-${e.id}@website`,start:Date.parse(e.at),end:Date.parse(e.at)+durationFromTreatment(e.treatment)*60000,
    summary:`Website booking: ${shortTreatment(e.treatment)} – ${e.name.split(/\s+/)[0]}`,location:e.location,
  }]:[]);
  return new Response(buildIcs(`${c.businessName} website bookings`,events,now),{headers:{
    'content-type':'text/calendar; charset=utf-8','cache-control':'no-store','x-robots-tag':'noindex',
    'content-disposition':'inline; filename="website-bookings.ics"',
  }});
}
