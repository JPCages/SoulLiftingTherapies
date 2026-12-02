// Linking Emma's Fresha diary with the website diary, using Fresha's own
// calendar links (Fresha has no API for this):
//  - Fresha → website: Fresha's "Export events to calendar" link. The website reads
//    it and treats every appointment as busy, so customers cannot book over them.
//  - Website → Fresha: the website publishes its bookings as a calendar link that
//    Emma adds in Fresha ("Import"), where they show as blocked time.
import {randomBytes,timingSafeEqual} from 'node:crypto';
import {getSetting,setSetting} from './db';
import {parseIcs,type CalEvent} from './ics';

export const FRESHA_URL_KEY='fresha_ics_url';
export const FRESHA_STATUS_KEY='fresha_ics_status';
export const FEED_TOKEN_KEY='diary_feed_token';
const FRESH_FOR=5*60*1000;        // read Fresha again after 5 minutes
const STALE_AFTER=2*60*60*1000;   // no good read for 2 hours: stop offering times
const MAX_BYTES=3*1024*1024;

export type FreshaStatus={at:string|null;ok:boolean;count:number;error:string|null};
type Cache={url:string;fetched:number;goodAt:number;events:CalEvent[]};
const g=globalThis as unknown as {freshaCache?:Cache};

// Only https calendar links to a real host name; webcal:// is the same thing.
export function cleanCalendarUrl(input:string):string|null{
  const raw=input.trim().replace(/^webcals?:\/\//i,'https://');
  let u:URL;try{u=new URL(raw)}catch{return null}
  if(u.protocol!=='https:'||u.username||u.password)return null;
  const h=u.hostname.toLowerCase();
  if(h==='localhost'||h.endsWith('.local')||h.endsWith('.internal')||/^[\d.]+$/.test(h)||h.includes(':')||!h.includes('.'))return null;
  return u.toString();
}

export async function fetchCalendar(url:string):Promise<CalEvent[]>{
  const ctl=new AbortController();const t=setTimeout(()=>ctl.abort(),8000);
  try{
    const r=await fetch(url,{signal:ctl.signal,redirect:'follow',headers:{accept:'text/calendar,*/*'}});
    if(!r.ok)throw new Error(`Fresha answered ${r.status}`);
    const text=await r.text();
    if(text.length>MAX_BYTES)throw new Error('The calendar is too large');
    if(!/BEGIN:VCALENDAR/.test(text))throw new Error('That link is not a calendar');
    const now=Date.now();
    return parseIcs(text,now-2*86400000,now+400*86400000);
  }finally{clearTimeout(t)}
}

async function saveStatus(s:FreshaStatus){await setSetting(FRESHA_STATUS_KEY,JSON.stringify(s)).catch(()=>{})}
export async function freshaStatus():Promise<{linked:boolean;status:FreshaStatus|null}>{
  const [url,raw]=await Promise.all([getSetting(FRESHA_URL_KEY),getSetting(FRESHA_STATUS_KEY)]);
  let status:FreshaStatus|null=null;try{status=raw?JSON.parse(raw):null}catch{}
  return {linked:!!url,status};
}

// Fresha's appointments as busy times. `ok:false` means a link is set but Fresha
// could not be read recently, so the website should not offer times it cannot check.
export async function freshaBusy(force=false):Promise<{ok:boolean;linked:boolean;events:CalEvent[]}>{
  const url=await getSetting(FRESHA_URL_KEY);
  if(!url){g.freshaCache=undefined;return {ok:true,linked:false,events:[]}}
  const now=Date.now();
  let c=g.freshaCache?.url===url?g.freshaCache:undefined;
  if(force||!c||now-c.fetched>FRESH_FOR){
    try{
      const events=await fetchCalendar(url);
      c={url,fetched:now,goodAt:now,events};
      await saveStatus({at:new Date(now).toISOString(),ok:true,count:events.length,error:null});
    }catch(e){
      const msg=e instanceof Error?(e.name==='AbortError'?'Fresha did not answer in time':e.message):'Could not read Fresha';
      console.error('Fresha calendar read failed:',msg);
      c={url,fetched:now,goodAt:c?.goodAt??0,events:c?.events??[]};
      await saveStatus({at:new Date(now).toISOString(),ok:false,count:c.events.length,error:msg});
    }
    g.freshaCache=c;
  }
  return {ok:now-c.goodAt<STALE_AFTER,linked:true,events:c.events};
}

export async function linkFresha(input:string):Promise<{ok:true;count:number}|{ok:false;error:string}>{
  const url=cleanCalendarUrl(input);
  if(!url)return {ok:false,error:'Paste the full calendar link from Fresha. It starts with https:// or webcal://.'};
  try{
    const events=await fetchCalendar(url);
    await setSetting(FRESHA_URL_KEY,url);
    g.freshaCache={url,fetched:Date.now(),goodAt:Date.now(),events};
    await saveStatus({at:new Date().toISOString(),ok:true,count:events.length,error:null});
    return {ok:true,count:events.length};
  }catch(e){
    return {ok:false,error:`Could not read that link: ${e instanceof Error?e.message:'unknown error'}. Check you copied the whole link.`};
  }
}
export async function unlinkFresha(){await setSetting(FRESHA_URL_KEY,null);await setSetting(FRESHA_STATUS_KEY,null);g.freshaCache=undefined}

// The private link Emma pastes into Fresha. Anyone with it can see booking
// times, treatments and first names, so it is long, random and can be replaced.
export async function feedToken(renew=false):Promise<string>{
  const cur=await getSetting(FEED_TOKEN_KEY);
  if(cur&&!renew)return cur;
  const t=randomBytes(24).toString('base64url');
  await setSetting(FEED_TOKEN_KEY,t);
  return t;
}
export async function feedTokenMatches(given:string):Promise<boolean>{
  const cur=await getSetting(FEED_TOKEN_KEY);
  if(!cur||given.length!==cur.length)return false;
  return timingSafeEqual(Buffer.from(given),Buffer.from(cur));
}
