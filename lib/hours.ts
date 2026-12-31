// Opening hours per salon, kept day by day so they can be shown tidily on the
// site and given to Google in the form it reads (schema.org openingHours).
import type {OpeningHours,SiteContent} from './site-content';

export const DAY_NAMES=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'] as const;
const SCHEMA_DAYS=DAY_NAMES.map(d=>`https://schema.org/${d}`);
const TIME=/^([01]\d|2[0-3]):[0-5]\d$/;

// Rows that are complete and make sense (closing after opening), in day order
// with Monday first, as people read a week.
export function validHours(rows:unknown):OpeningHours[]{
  if(!Array.isArray(rows))return [];
  const order=(d:number)=>(d+6)%7;
  return rows.filter((h):h is OpeningHours=>!!h&&typeof h==='object'
    &&Number.isInteger((h as OpeningHours).day)&&(h as OpeningHours).day>=0&&(h as OpeningHours).day<=6
    &&typeof (h as OpeningHours).location==='string'&&(h as OpeningHours).location.trim()!==''
    &&TIME.test((h as OpeningHours).open)&&TIME.test((h as OpeningHours).close)
    &&(h as OpeningHours).close>(h as OpeningHours).open)
    .sort((a,b)=>order(a.day)-order(b.day)||a.open.localeCompare(b.open));
}

export const hoursFor=(c:Pick<SiteContent,'openingHours'>,location:string)=>validHours(c.openingHours).filter(h=>h.location===location);

// "9.30am", "3pm", "12.15pm": the way times are usually written in the UK.
export function clock(t:string):string{
  const [h,m]=t.split(':').map(Number);
  const suffix=h>=12?'pm':'am', h12=h%12===0?12:h%12;
  return `${h12}${m?`.${String(m).padStart(2,'0')}`:''}${suffix}`;
}

// One line per day: "Tuesday 9.30am–3pm, 5pm–8pm".
export function hoursLines(rows:OpeningHours[]):string[]{
  const byDay=new Map<number,OpeningHours[]>();
  for(const h of rows)byDay.set(h.day,[...(byDay.get(h.day)??[]),h]);
  return [...byDay.entries()].map(([d,list])=>`${DAY_NAMES[d]} ${list.map(h=>`${clock(h.open)}–${clock(h.close)}`).join(', ')}`);
}

// The hours to show for a salon: the day-by-day hours when set, otherwise the
// free text she typed (older content).
export function shownHours(c:SiteContent,location:'Horncastle'|'Woodhall Spa'):string[]{
  const rows=hoursFor(c,location);
  if(rows.length)return hoursLines(rows);
  const text=(location==='Horncastle'?c.horncastleHours:c.woodhallHours)||'';
  return text.trim()?[text.trim()]:[];
}

// schema.org OpeningHoursSpecification for one salon. Only the day-by-day hours
// are used; free text is never guessed into hours for Google.
export function hoursSchema(rows:OpeningHours[]){
  return rows.map(h=>({'@type':'OpeningHoursSpecification',dayOfWeek:SCHEMA_DAYS[h.day],opens:h.open,closes:h.close}));
}

// Her diary working hours, as a starting point for opening hours.
export function fromDiary(c:Pick<SiteContent,'diaryHours'>):OpeningHours[]{
  return validHours((c.diaryHours??[]).map(h=>({day:h.day,location:h.location,open:h.start,close:h.end})));
}
