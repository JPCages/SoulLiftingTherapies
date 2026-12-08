import {describe,it,expect} from 'vitest';
import {durationMinutes,durationFromTreatment,diarySettings,slotsForDay,freeDays,isFree,ukTime,ukDate,ukClock,holdIsLive} from '../lib/diary';

const hours=[{day:4,location:'Woodhall Spa',start:'09:00',end:'12:00'},{day:4,location:'Horncastle',start:'13:00',end:'15:00'}];
const s=diarySettings({diaryHours:hours,diaryGapMins:15,diaryStepMins:30,diaryNoticeHours:12,diaryAheadDays:42});
const NOW=Date.parse('2026-12-01T20:00:00Z'); // Tuesday evening
const THU='2026-12-03';

describe('treatment lengths',()=>{
  it('reads the durations used in the treatment list',()=>{
    expect(durationMinutes('20 minutes')).toBe(20);
    expect(durationMinutes('1 hour 10 minutes')).toBe(70);
    expect(durationMinutes('1 hour 30 minutes')).toBe(90);
    expect(durationMinutes('90 minute deluxe full body massage')).toBe(90);
    expect(durationMinutes('25 minutes each')).toBe(25);
    expect(durationMinutes('')).toBe(60);
    expect(durationFromTreatment('Scalp massage (£20, 20 minutes)')).toBe(20);
    expect(durationFromTreatment('Deep tissue back massage')).toBe(60);
  });
});

describe('UK time',()=>{
  it('handles winter and summer time',()=>{
    expect(new Date(ukTime('2026-12-03',10*60)).toISOString()).toBe('2026-12-03T10:00:00.000Z');
    expect(new Date(ukTime('2026-07-03',10*60)).toISOString()).toBe('2026-07-03T09:00:00.000Z');
    expect(ukDate(Date.parse('2026-07-03T23:30:00Z'))).toBe('2026-07-04');
    expect(ukClock(Date.parse('2026-07-03T09:00:00Z'))).toBe('10:00');
    // The clocks go forward on 29 Mar 2026: 10:00 that day is 09:00 UTC.
    expect(new Date(ukTime('2026-03-29',10*60)).toISOString()).toBe('2026-03-29T09:00:00.000Z');
  });
});

describe('free times',()=>{
  it('fits the treatment inside working hours at the right salon',()=>{
    const w=slotsForDay(THU,'Woodhall Spa',45,s,[],NOW).map(x=>x.time);
    expect(w).toEqual(['09:00','09:30','10:00','10:30','11:00']);
    expect(slotsForDay(THU,'Horncastle',90,s,[],NOW).map(x=>x.time)).toEqual(['13:00','13:30']);
    expect(slotsForDay('2026-12-02','Woodhall Spa',45,s,[],NOW)).toEqual([]); // not working Wednesdays
  });
  it('keeps clear of bookings, with the gap either side',()=>{
    const busy=[{start:ukTime(THU,10*60),end:ukTime(THU,10*60+20)}]; // 10:00-10:20
    expect(slotsForDay(THU,'Woodhall Spa',30,s,busy,NOW).map(x=>x.time)).toEqual(['09:00','11:00','11:30']); // 10:30 is inside the 15-minute gap after 10:20
  });
  it('respects blocked-out time, notice and how far ahead',()=>{
    const allDay=[{start:ukTime(THU,0),end:ukTime(THU,24*60)}];
    expect(slotsForDay(THU,'Woodhall Spa',30,s,allDay,NOW)).toEqual([]);
    const late=Date.parse('2026-12-02T22:00:00Z'); // 12 hours' notice rules out Thursday 09:00 and 09:30
    expect(slotsForDay(THU,'Woodhall Spa',30,s,[],late)[0].time).toBe('10:00');
    const short=diarySettings({diaryHours:hours,diaryAheadDays:7});
    expect(freeDays('Either',30,short,[],NOW).map(d=>d.date)).toEqual(['2026-12-03']);
  });
  it('lists days for either salon, and only days with a free time',()=>{
    const days=freeDays('Either',30,s,[],NOW);
    expect(days[0].date).toBe(THU);
    expect(new Set(days[0].slots.map(x=>x.location))).toEqual(new Set(['Woodhall Spa','Horncastle']));
    expect(days.every(d=>new Date(d.date+'T12:00:00Z').getUTCDay()===4)).toBe(true);
    expect(freeDays('Horncastle',30,s,[],NOW)[0].slots.every(x=>x.location==='Horncastle')).toBe(true);
  });
  it('checks an exact time again at booking',()=>{
    const at=new Date(ukTime(THU,9*60+30)).toISOString();
    expect(isFree(at,'Woodhall Spa',30,s,[],NOW)).toBe(true);
    expect(isFree(at,'Horncastle',30,s,[],NOW)).toBe(false);
    expect(isFree(new Date(ukTime(THU,9*60+10)).toISOString(),'Woodhall Spa',30,s,[],NOW)).toBe(false); // off the grid
    expect(isFree(at,'Woodhall Spa',30,s,[{start:ukTime(THU,9*60+30),end:ukTime(THU,10*60)}],NOW)).toBe(false);
    expect(isFree('nonsense','Woodhall Spa',30,s,[],NOW)).toBe(false);
  });
  it('ignores broken hours rows and caps the settings',()=>{
    const x=diarySettings({diaryHours:[{day:9,location:'X',start:'09:00',end:'10:00'},{day:1,location:'Horncastle',start:'12:00',end:'09:00'},{day:1,location:'Horncastle',start:'09:00',end:'10:00'}],diaryGapMins:-5,diaryStepMins:7});
    expect(x.hours).toHaveLength(1);expect(x.gapMins).toBe(15);expect(x.stepMins).toBe(15);
  });
  it('knows when a hold has run out',()=>{
    expect(holdIsLive('2026-12-01T20:10:00Z',NOW)).toBe(true);
    expect(holdIsLive('2026-12-01T19:59:00Z',NOW)).toBe(false);
    expect(holdIsLive(null,NOW)).toBe(false);
  });
});

import {depositPayable} from '../lib/diary';
describe('deposit pay links',()=>{
  const base={deposit_status:'due',deposit_pennies:1000,appointment_at:'2027-01-05T17:00:00Z',hold_until:null};
  it('keep working after Emma changes the status button',()=>{
    expect(depositPayable({...base,status:'confirmed'})).toBe(true);
    expect(depositPayable({...base,status:'offered'})).toBe(true);   // tapped "Replied, waiting"
    expect(depositPayable({...base,status:'new'})).toBe(true);       // tapped "Move back"
  });
  it('stop for cancelled, declined, paid, or no time given',()=>{
    expect(depositPayable({...base,status:'declined'})).toBe(false);
    expect(depositPayable({...base,status:'cancelled'})).toBe(false);
    expect(depositPayable({...base,status:'confirmed',deposit_status:'paid'})).toBe(false);
    expect(depositPayable({...base,status:'offered',appointment_at:null})).toBe(false);
  });
  it('online holds only while the hold lasts',()=>{
    const now=Date.parse('2026-12-08T20:00:00Z');
    expect(depositPayable({...base,status:'held',hold_until:'2026-12-08T20:10:00Z'},now)).toBe(true);
    expect(depositPayable({...base,status:'held',hold_until:'2026-12-08T19:50:00Z'},now)).toBe(false);
  });
});
