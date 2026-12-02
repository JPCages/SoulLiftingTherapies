// Just enough iCalendar (RFC 5545) to read a calendar feed as busy times and
// to publish Emma's website bookings as a feed. Pure functions, no I/O.
import {ukTime} from './diary';

export type CalEvent={start:number;end:number;summary:string;uid:string};

// Long lines are folded onto continuation lines that start with a space or tab.
const unfold=(text:string)=>text.replace(/\r\n/g,'\n').replace(/\n[ \t]/g,'').split('\n');

function parseDate(value:string,params:string):{ms:number;allDay:boolean}|null{
  const v=value.trim();
  let m=/^(\d{4})(\d{2})(\d{2})$/.exec(v);
  if(m)return {ms:ukTime(`${m[1]}-${m[2]}-${m[3]}`,0),allDay:true};
  m=/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/.exec(v);
  if(!m)return null;
  if(m[7]==='Z')return {ms:Date.UTC(+m[1],+m[2]-1,+m[3],+m[4],+m[5],+m[6]),allDay:false};
  // A local time (with or without a TZID): Emma works in the UK, so read it as UK time.
  void params;
  return {ms:ukTime(`${m[1]}-${m[2]}-${m[3]}`,+m[4]*60+ +m[5])+ +m[6]*1000,allDay:false};
}
// "PT1H30M", "P1D", "P2W" → milliseconds.
function parseDuration(v:string):number|null{
  const m=/^P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(v.trim());
  if(!m)return null;
  const [w,d,h,mi,s]=m.slice(1).map(x=>Number(x||0));
  return ((((w*7+d)*24+h)*60+mi)*60+s)*1000;
}
const unescape=(s:string)=>s.replace(/\\n/gi,' ').replace(/\\([,;\\])/g,'$1').trim();

// Events that take up time, between `from` and `to`. Cancelled and "free" events
// are skipped. Repeating events count once (their first time): appointment
// feeds list each appointment separately.
export function parseIcs(text:string,from:number,to:number):CalEvent[]{
  const out:CalEvent[]=[];
  let cur:Record<string,{value:string;params:string}>|null=null;
  for(const line of unfold(text)){
    if(line==='BEGIN:VEVENT'){cur={};continue}
    if(line==='END:VEVENT'&&cur){
      const s=cur.DTSTART&&parseDate(cur.DTSTART.value,cur.DTSTART.params);
      if(s&&cur.STATUS?.value.trim().toUpperCase()!=='CANCELLED'&&cur.TRANSP?.value.trim().toUpperCase()!=='TRANSPARENT'){
        const e=cur.DTEND&&parseDate(cur.DTEND.value,cur.DTEND.params);
        const dur=cur.DURATION?parseDuration(cur.DURATION.value):null;
        const end=e?e.ms:dur!==null?s.ms+dur:s.allDay?s.ms+86400000:s.ms;
        if(end>s.ms&&end>from&&s.ms<to)out.push({start:s.ms,end,summary:unescape(cur.SUMMARY?.value??'').slice(0,120),uid:(cur.UID?.value??'').trim()});
      }
      cur=null;continue;
    }
    if(!cur)continue;
    const colon=line.indexOf(':');if(colon<1)continue;
    const head=line.slice(0,colon), value=line.slice(colon+1);
    const semi=head.indexOf(';');
    const name=(semi<0?head:head.slice(0,semi)).toUpperCase();
    cur[name]??={value,params:semi<0?'':head.slice(semi+1)};
  }
  return out.sort((a,b)=>a.start-b.start);
}

const stamp=(ms:number)=>new Date(ms).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
const esc=(s:string)=>s.replace(/\\/g,'\\\\').replace(/;/g,'\\;').replace(/,/g,'\\,').replace(/\r?\n/g,'\\n');
// Lines over 75 octets are folded, as calendar apps expect.
const fold=(line:string)=>{const parts:string[]=[];let s=line;while(s.length>73){parts.push(s.slice(0,73));s=s.slice(73)}parts.push(s);return parts.join('\r\n ')};

export function buildIcs(name:string,events:{uid:string;start:number;end:number;summary:string;location?:string}[],now=Date.now()):string{
  return [
    'BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Growth Workshop//Salon diary//EN','CALSCALE:GREGORIAN','METHOD:PUBLISH',
    fold(`X-WR-CALNAME:${esc(name)}`),'X-PUBLISHED-TTL:PT15M',
    ...events.flatMap(e=>['BEGIN:VEVENT',fold(`UID:${esc(e.uid)}`),`DTSTAMP:${stamp(now)}`,`DTSTART:${stamp(e.start)}`,`DTEND:${stamp(e.end)}`,
      fold(`SUMMARY:${esc(e.summary)}`),...(e.location?[fold(`LOCATION:${esc(e.location)}`)]:[]),'TRANSP:OPAQUE','END:VEVENT']),
    'END:VCALENDAR','',
  ].join('\r\n');
}
