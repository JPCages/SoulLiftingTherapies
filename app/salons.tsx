import Link from 'next/link';
import type {SiteContent} from '@/lib/site-content';
import {TOWNS,mapLink,townLive} from '@/lib/towns';
import {shownHours} from '@/lib/hours';

// Both salons with address, hours and a map link: on treatment and town pages.
export default function Salons({content:c,only,heading='Where to find Emma'}:{content:SiteContent;only?:'horncastle'|'woodhall';heading?:string}){
  const towns=TOWNS.filter(t=>t.address(c)&&(!only||t.key===only));
  if(!towns.length)return null;
  return <section className="tp-where" aria-labelledby="tp-where-h">
    <h2 id="tp-where-h">{heading}</h2>
    <div className="tp-where-grid">
      {towns.map(t=>{const hours=shownHours(c,t.name);return <div className="tp-salon" key={t.key}>
        <h3>{only||!townLive(c,t)?t.name:<Link href={t.path}>{t.name}</Link>}</h3>
        <p>{t.address(c)}</p>
        {hours.length>0&&<ul className="tp-hours">{hours.map(h=><li key={h}>{h}</li>)}</ul>}
        <p className="tp-links"><a href={mapLink(t.address(c))} target="_blank" rel="noopener">Directions</a>{c.phone&&<a href={`tel:${c.phone.replace(/\s/g,'')}`}>{c.phone}</a>}</p>
      </div>})}
    </div>
  </section>;
}
