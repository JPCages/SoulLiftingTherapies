import {readSiteContent,diaryBusy,createOnlineBooking} from '@/lib/db';
import {publicContent} from '@/lib/site-content';
import {currentCustomerId} from '@/lib/customer-auth';
import {clientIp,createRateLimiter} from '@/lib/rate-limit';
import {diarySettings,durationMinutes,freeDays,isFree,LOCATIONS} from '@/lib/diary';
import {depositMode,depositPennies} from '@/lib/reply';
import {onlineBookingEmails} from '@/lib/payments/notify';
import {freshaBusy} from '@/lib/fresha';

const PAUSED='Online booking is paused for a moment. Please send Emma a request below, or call her.';

export const dynamic='force-dynamic';
// Per-IP throttle on successful bookings: 6 per hour.
const limiter=createRateLimiter({limit:6,windowMs:60*60*1000});
const clean=(v:unknown,max:number)=>typeof v==='string'?v.trim().slice(0,max):'';

async function setup(serviceName:string){
  const c=publicContent(await readSiteContent());
  if(c.bookingMode!=='diary')return {c,off:true as const};
  const svc=c.categories.flatMap(cat=>cat.services).find(s=>s.name===serviceName);
  return {c,off:false as const,svc,settings:diarySettings(c)};
}

// Free times for one treatment: GET /api/diary?service=Name&location=Horncastle|Woodhall Spa|Either
export async function GET(request:Request){
  if(!process.env.DATABASE_URL)return Response.json({error:'Online booking is not available yet.'},{status:503});
  const q=new URL(request.url).searchParams;
  const {off,svc,settings}=await setup(clean(q.get('service'),120));
  if(off)return Response.json({error:'Online booking is switched off.'},{status:404});
  if(!svc)return Response.json({error:'Please choose a treatment.'},{status:400});
  const now=Date.now();
  // Fresha appointments, when Emma has linked Fresha, count as busy too.
  const fresha=await freshaBusy();
  if(!fresha.ok)return Response.json({days:[],locations:[...new Set(settings.hours.map(h=>h.location))],error:PAUSED},{headers:{'cache-control':'no-store'}});
  const busy=[...await diaryBusy(now,now+(settings.aheadDays+1)*86400000),...fresha.events];
  const days=freeDays(clean(q.get('location'),40)||'Either',durationMinutes(svc.duration),settings,busy,now);
  return Response.json({days,locations:[...new Set(settings.hours.map(h=>h.location))]},{headers:{'cache-control':'no-store'}});
}

// Book a time the customer picked.
export async function POST(request:Request){
  if(!process.env.DATABASE_URL)return Response.json({error:'Online booking is not available yet. Please call or message Emma.'},{status:503});
  let body:Record<string,unknown>;
  try{body=await request.json() as Record<string,unknown>}catch{return Response.json({error:'Invalid request'},{status:400})}
  if(clean(body.website,80))return Response.json({ok:true,confirmed:true}); // honeypot
  const name=clean(body.name,80), phone=clean(body.phone,32), email=clean(body.email,120).toLowerCase(), notes=clean(body.notes,600);
  const location=clean(body.location,40), at=clean(body.at,40);
  if(!name)return Response.json({error:'Please add your name.'},{status:400});
  if(phone.replace(/\D/g,'').length<10)return Response.json({error:'Please add a mobile number Emma can reach you on.'},{status:400});
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))return Response.json({error:'Please add your email address, so we can send your confirmation.'},{status:400});
  if(!LOCATIONS.includes(location as typeof LOCATIONS[number]))return Response.json({error:'Please choose a time again.'},{status:400});
  const {c,off,svc,settings}=await setup(clean(body.service,120));
  if(off)return Response.json({error:'Online booking is switched off. Please send Emma a request instead.'},{status:404});
  if(!svc)return Response.json({error:'Please choose a treatment.'},{status:400});
  if(limiter.isLimited(clientIp(request)))return Response.json({error:'That is several bookings already. Please call or text Emma.'},{status:429});
  const duration=durationMinutes(svc.duration);
  const fresha=await freshaBusy(true); // read Fresha fresh, right before booking
  if(!fresha.ok)return Response.json({error:PAUSED},{status:503});
  const card=depositMode(c)==='card'?depositPennies(c):null;
  const b=await createOnlineBooking({name,email,phone,location,at,notes:notes||null,customerId:await currentCustomerId().catch(()=>null),
    treatment:`${svc.name} (${svc.price}, ${svc.duration})`,depositPennies:card,holdMins:settings.holdMins},
    busy=>isFree(at,location,duration,settings,[...busy,...fresha.events],Date.now()));
  if(!b)return Response.json({error:'Sorry, that time has just gone. Please pick another.',taken:true},{status:409});
  limiter.record(clientIp(request));
  if(b.status==='held')return Response.json({ok:true,pay:`/pay/${b.deposit_token}`});
  await onlineBookingEmails(b);
  return Response.json({ok:true,confirmed:true});
}
