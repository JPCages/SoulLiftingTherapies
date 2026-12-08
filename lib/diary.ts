// Emma's online diary: which times a customer can book themselves.
// Pure functions only (no database), so the slot maths can be tested directly.
//
// Free time = Emma's working hours for that weekday and salon
//           - anything already booked (plus the gap she wants between clients)
//           - anything she has blocked out
//           - anything sooner than her minimum notice, or further ahead than she takes bookings.
// All times are UK times (Europe/London), whatever the server's own clock zone.

export type DiaryHours={day:number;location:string;start:string;end:string};
export type DiarySettings={hours:DiaryHours[];gapMins:number;stepMins:number;noticeHours:number;aheadDays:number;holdMins:number};
export type Busy={start:number;end:number};
export type Slot={at:string;time:string;location:string};
export type DiaryDay={date:string;label:string;slots:Slot[]};

export const LOCATIONS=['Horncastle','Woodhall Spa'] as const;
export const WEEKDAYS=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

const HHMM=/^([01]\d|2[0-3]):([0-5]\d)$/;
const mins=(t:string)=>{const m=HHMM.exec(t);return m?Number(m[1])*60+Number(m[2]):NaN};
const clampInt=(v:unknown,lo:number,hi:number,dflt:number)=>{const n=Math.round(Number(v));return Number.isFinite(n)&&n>=lo&&n<=hi?n:dflt};

// The diary settings as saved in the site content, with safe defaults and junk removed.
export function diarySettings(c:{diaryHours?:unknown;diaryGapMins?:unknown;diaryStepMins?:unknown;diaryNoticeHours?:unknown;diaryAheadDays?:unknown}):DiarySettings{
  const hours=(Array.isArray(c.diaryHours)?c.diaryHours:[]).filter((h):h is DiaryHours=>!!h&&typeof h==='object'
    &&Number.isInteger((h as DiaryHours).day)&&(h as DiaryHours).day>=0&&(h as DiaryHours).day<=6
    &&typeof (h as DiaryHours).location==='string'&&(h as DiaryHours).location.trim()!==''
    &&mins((h as DiaryHours).start)<mins((h as DiaryHours).end));
  return {
    hours,
    gapMins:clampInt(c.diaryGapMins,0,120,15),
    stepMins:[15,30,60].includes(Number(c.diaryStepMins))?Number(c.diaryStepMins):15,
    noticeHours:clampInt(c.diaryNoticeHours,0,168,12),
    aheadDays:clampInt(c.diaryAheadDays,1,180,42),
    holdMins:15,
  };
}

// "1 hour 10 minutes" → 70, "45 minutes" → 45, "90 minute deluxe…" → 90. Unknown → 60.
export function durationMinutes(text:string|undefined|null):number{
  const s=String(text??'').toLowerCase();
  const h=/(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\b/.exec(s);
  const m=/(\d+)\s*(?:minutes?|mins?|m)\b/.exec(s);
  const total=(h?Math.round(parseFloat(h[1])*60):0)+(m?Number(m[1]):0);
  return total>0&&total<=8*60?total:60;
}
// The duration inside a stored treatment line, e.g. "Scalp massage (£20, 20 minutes)".
export function durationFromTreatment(treatment:string):number{
  const inBrackets=/\(([^()]*)\)\s*$/.exec(treatment);
  return durationMinutes(inBrackets?inBrackets[1].split(',').slice(1).join(','):treatment);
}

// --- UK time ---------------------------------------------------------------
const londonParts=(ms:number)=>{
  const p=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(ms));
  const g=(t:string)=>Number(p.find(x=>x.type===t)?.value);
  return {y:g('year'),mo:g('month'),d:g('day'),h:g('hour'),mi:g('minute')};
};
// Minutes the UK is ahead of UTC at that instant (0 in winter, 60 in summer).
const ukOffset=(ms:number)=>{const p=londonParts(ms);return Math.round((Date.UTC(p.y,p.mo-1,p.d,p.h,p.mi)-Math.floor(ms/60000)*60000)/60000)};
// A UK wall-clock time on a UK date, as a real instant.
export function ukTime(date:string,minutesIntoDay:number):number{
  const [y,mo,d]=date.split('-').map(Number);
  const guess=Date.UTC(y,mo-1,d,0,minutesIntoDay);
  const first=guess-ukOffset(guess)*60000;
  return guess-ukOffset(first)*60000;
}
export const ukDate=(ms:number)=>{const p=londonParts(ms);return `${p.y}-${String(p.mo).padStart(2,'0')}-${String(p.d).padStart(2,'0')}`};
export const ukClock=(ms:number)=>{const p=londonParts(ms);return `${String(p.h).padStart(2,'0')}:${String(p.mi).padStart(2,'0')}`};
const weekday=(date:string)=>{const [y,mo,d]=date.split('-').map(Number);return new Date(Date.UTC(y,mo-1,d)).getUTCDay()};
const addDays=(date:string,n:number)=>{const [y,mo,d]=date.split('-').map(Number);return new Date(Date.UTC(y,mo-1,d+n)).toISOString().slice(0,10)};
export const dayLabel=(date:string)=>{const [y,mo,d]=date.split('-').map(Number);return new Date(Date.UTC(y,mo-1,d,12)).toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'})};

// --- Slots -------------------------------------------------------------------
const overlaps=(a:Busy,b:Busy)=>a.start<b.end&&b.start<a.end;

// Free start times on one UK date at one salon for a treatment of `duration` minutes.
export function slotsForDay(date:string,location:string,duration:number,s:DiarySettings,busy:Busy[],now:number):Slot[]{
  const earliest=now+s.noticeHours*3600000;
  const latest=ukTime(addDays(ukDate(now),s.aheadDays),0);
  const gap=s.gapMins*60000;
  const out:Slot[]=[];
  for(const h of s.hours.filter(x=>x.day===weekday(date)&&x.location===location)){
    const open=mins(h.start), close=mins(h.end);
    for(let t=open;t+duration<=close;t+=s.stepMins){
      const start=ukTime(date,t), end=ukTime(date,t+duration);
      if(start<earliest||start>=latest)continue;
      // The gap goes around other bookings, so Emma has time to turn the room round.
      if(busy.some(b=>overlaps({start,end},{start:b.start-gap,end:b.end+gap})))continue;
      out.push({at:new Date(start).toISOString(),time:ukClock(start),location});
    }
  }
  return out.sort((a,b)=>a.at.localeCompare(b.at));
}

// Every bookable day from today, for one salon or both ("Either"). Days with no
// free time are left out so the customer only sees dates they can actually pick.
export function freeDays(location:string,duration:number,s:DiarySettings,busy:Busy[],now:number):DiaryDay[]{
  const places=LOCATIONS.includes(location as typeof LOCATIONS[number])?[location]:[...new Set(s.hours.map(h=>h.location))];
  const days:DiaryDay[]=[];
  const today=ukDate(now);
  for(let i=0;i<=s.aheadDays;i++){
    const date=addDays(today,i);
    const slots=places.flatMap(p=>slotsForDay(date,p,duration,s,busy,now)).sort((a,b)=>a.at.localeCompare(b.at)||a.location.localeCompare(b.location));
    if(slots.length)days.push({date,label:dayLabel(date),slots});
  }
  return days;
}

// Is this exact start time still free? Used again, inside a lock, at the moment of booking.
export function isFree(at:string,location:string,duration:number,s:DiarySettings,busy:Busy[],now:number):boolean{
  const ms=Date.parse(at);
  if(!Number.isFinite(ms))return false;
  return slotsForDay(ukDate(ms),location,duration,s,busy,now).some(x=>x.at===new Date(ms).toISOString());
}

// Is a held time still being kept for the customer?
export const holdIsLive=(holdUntil:string|null|undefined,now=Date.now())=>!!holdUntil&&new Date(holdUntil).getTime()>now;

// Can this booking's deposit be paid? Once Emma has given it a time and a deposit
// is due, the pay link keeps working whatever status button she taps afterwards
// ("Replied, waiting", "Move back"); only a cancelled or declined booking, or an
// online hold that ran out, stops it.
export function depositPayable(b:{status:string;deposit_status:string|null;deposit_pennies:number|null;appointment_at:string|null;hold_until?:string|null},now=Date.now()):boolean{
  if(b.deposit_status!=='due'||!b.deposit_pennies)return false;
  if(b.status==='held')return holdIsLive(b.hold_until,now);
  if(b.status==='confirmed')return true;
  return (b.status==='new'||b.status==='offered')&&!!b.appointment_at;
}
