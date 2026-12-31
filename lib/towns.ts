// The two salons, and the page each town gets (/horncastle, /woodhall-spa).
// The pages stay off until Emma publishes them from the Desk, because their
// wording is hers to approve.
import type {SiteContent} from './site-content';

export type TownKey='horncastle'|'woodhall';
export type Town={key:TownKey;name:'Horncastle'|'Woodhall Spa';path:string;address:(c:SiteContent)=>string;intro:(c:SiteContent)=>string};

export const TOWNS:Town[]=[
  {key:'horncastle',name:'Horncastle',path:'/horncastle',address:c=>(c.horncastle||'').trim(),intro:c=>(c.townIntroHorncastle||'').trim()},
  {key:'woodhall',name:'Woodhall Spa',path:'/woodhall-spa',address:c=>(c.woodhall||'').trim(),intro:c=>(c.townIntroWoodhall||'').trim()},
];

export const townByKey=(k:TownKey)=>TOWNS.find(t=>t.key===k)!;
// A town page is public only once published, and only for a salon with an address.
export const townLive=(c:SiteContent,t:Town)=>c.townPagesLive===true&&!!t.address(c);
export const liveTowns=(c:SiteContent)=>TOWNS.filter(t=>townLive(c,t));

// The wording used until Emma writes her own: only facts already in the Desk.
export function defaultTownIntro(c:SiteContent,t:Town):string{
  const a=t.address(c);
  return a?`${c.businessName} treatments in ${t.name}, with Emma at ${a}.`:'';
}

// "Coco Hair & Beauty, 25 Bull Ring, Horncastle, LN9 5HU" -> parts for Google.
const POSTCODE=/\b([A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2})\s*$/i;
export function postalAddress(address:string,town:string){
  const text=address.trim();
  const pc=POSTCODE.exec(text)?.[1]?.toUpperCase().replace(/\s*(\d[A-Z]{2})$/,' $1');
  const parts=text.replace(POSTCODE,'').split(',').map(s=>s.trim()).filter(Boolean)
    .filter(p=>p.toLowerCase()!==town.toLowerCase()&&!/^lincolnshire$/i.test(p));
  return {
    '@type':'PostalAddress',
    ...(parts.length?{streetAddress:parts.join(', ')}:{}),
    addressLocality:town,
    ...(/lincolnshire/i.test(text)||pc?.startsWith('LN')?{addressRegion:'Lincolnshire'}:{}),
    ...(pc?{postalCode:pc}:{}),
    addressCountry:'GB',
  };
}

// A Google Maps search for the address: a plain link, no embedded map or tracking.
export const mapLink=(address:string)=>`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
