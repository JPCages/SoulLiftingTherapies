import {describe,it,expect} from 'vitest';
import {parseIcs,buildIcs} from '../lib/ics';
import {cleanCalendarUrl} from '../lib/fresha';

const FEED=['BEGIN:VCALENDAR','VERSION:2.0',
 'BEGIN:VEVENT','UID:a1','DTSTART:20261203T100000Z','DTEND:20261203T110000Z','SUMMARY:Appointment','END:VEVENT',
 'BEGIN:VEVENT','UID:a2','DTSTART;TZID=Europe/London:20260703T100000','DURATION:PT1H30M','SUMMARY:Summer, local time','END:VEVENT',
 'BEGIN:VEVENT','UID:a3','DTSTART;VALUE=DATE:20261205','SUMMARY:Day off','END:VEVENT',
 'BEGIN:VEVENT','UID:a4','DTSTART:20261204T100000Z','DTEND:20261204T110000Z','STATUS:CANCELLED','END:VEVENT',
 'BEGIN:VEVENT','UID:a5','DTSTART:20261204T120000Z','DTEND:20261204T130000Z','TRANSP:TRANSPARENT','END:VEVENT',
 'BEGIN:VEVENT','UID:a6','DTSTART:20261206T090000Z','DTEND:20261206T09','END:VEVENT',
 'BEGIN:VEVENT','UID:long','DTSTART:20261207T090000Z','DTEND:20261207T100000Z','SUMMARY:A very long title that has been','  folded onto a second line','END:VEVENT',
 'END:VCALENDAR'].join('\r\n');
const ALL=[Date.parse('2026-01-01'),Date.parse('2027-12-31')] as const;

describe('reading a calendar feed',()=>{
  it('reads UTC, UK local, all-day and duration events',()=>{
    const ev=parseIcs(FEED,...ALL);
    const by=Object.fromEntries(ev.map(e=>[e.uid,e]));
    expect(new Date(by.a1.start).toISOString()).toBe('2026-12-03T10:00:00.000Z');
    expect(by.a1.end-by.a1.start).toBe(3600000);
    expect(new Date(by.a2.start).toISOString()).toBe('2026-07-03T09:00:00.000Z'); // BST
    expect(by.a2.end-by.a2.start).toBe(90*60000);
    expect(new Date(by.a3.start).toISOString()).toBe('2026-12-05T00:00:00.000Z');
    expect(by.a3.end-by.a3.start).toBe(86400000);
    expect(by.long.summary).toBe('A very long title that has been folded onto a second line');
  });
  it('skips cancelled, free and broken events, and anything outside the window',()=>{
    const ids=parseIcs(FEED,...ALL).map(e=>e.uid);
    expect(ids).not.toContain('a4');expect(ids).not.toContain('a5');expect(ids).not.toContain('a6');
    expect(parseIcs(FEED,Date.parse('2026-12-04'),Date.parse('2026-12-06')).map(e=>e.uid)).toEqual(['a3']);
    expect(parseIcs('nonsense',...ALL)).toEqual([]);
  });
  it('round-trips the website feed',()=>{
    const ics=buildIcs('Test, salon',[{uid:'slt-booking-1@website',start:Date.parse('2026-12-03T10:00:00Z'),end:Date.parse('2026-12-03T10:45:00Z'),summary:'Website booking: Facial, with; commas – Ann',location:'Woodhall Spa'}]);
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics.split('\r\n').every(l=>l.length<=75)).toBe(true);
    const [e]=parseIcs(ics,...ALL);
    expect(e.summary).toBe('Website booking: Facial, with; commas – Ann');
    expect(e.end-e.start).toBe(45*60000);
  });
});

describe('Fresha link',()=>{
  it('accepts https and webcal links only, to real hosts',()=>{
    expect(cleanCalendarUrl('webcal://calendar.fresha.com/feed/abc.ics')).toBe('https://calendar.fresha.com/feed/abc.ics');
    expect(cleanCalendarUrl(' https://www.fresha.com/x?y=1 ')).toBe('https://www.fresha.com/x?y=1');
    for(const bad of ['http://fresha.com/x','https://localhost/x','https://127.0.0.1/x','https://[::1]/x','https://intranet/x','https://u:p@fresha.com/x','javascript:alert(1)','ftp://fresha.com/x'])expect(cleanCalendarUrl(bad)).toBeNull();
  });
});
