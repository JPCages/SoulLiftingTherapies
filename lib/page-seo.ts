// Titles and Google descriptions for every public page. Each can be written by
// Emma in the Desk; until she does, one is built from the page's own content.
// A title she writes is used as it stands (she sees the whole line in the Desk
// preview); a built one gets " | <business name>" added by the site layout.
import type {Metadata} from 'next';
import type {Category,Service} from './sandbox-data';
import type {SeoPage,SiteContent} from './site-content';
import {categoryPath,clip,entryPrice,liveCategories,townsLine,treatmentPath} from './treatments';
import type {Town} from './towns';
import {photoUrl} from './frame';

const t=(s?:string)=>(s||'').trim();
const lower=(s:string)=>s.charAt(0).toLowerCase()+s.slice(1);

export type Seo={title:string;description:string;custom:boolean};

// The suffix the layout adds to built titles, for showing the full line in the Desk.
export const titleSuffix=(c:SiteContent)=>` | ${c.businessName}`;

function pick(custom:{title?:string;description?:string}|undefined,title:string,description:string):Seo{
  return {title:t(custom?.title)||title,description:clip(t(custom?.description)||description),custom:!!t(custom?.title)};
}
const where=(c:SiteContent)=>townsLine(c)||'Lincolnshire';

export function servicesSeo(c:SiteContent):Seo{
  const names=liveCategories(c).map(x=>x.name);
  const list=names.length>1?`${names.slice(0,-1).join(', ')} and ${names[names.length-1]}`:names.join('');
  return pick(c.pageSeo?.services,`Treatments in ${where(c)}`,
    `Emma’s treatment menu with prices and times: ${list}. ${c.businessName}, ${where(c)}.`);
}

export function categorySeo(c:SiteContent,cat:Category):Seo{
  const n=cat.services.length, from=entryPrice(cat);
  return pick({title:cat.seoTitle,description:cat.seoDescription},`${cat.name} in ${where(c)}`,
    `${t(cat.short)} ${n} treatment${n===1?'':'s'}${from?`, ${lower(from)}`:''}, with Emma at ${c.businessName} in ${where(c)}.`.trim());
}

export function treatmentSeo(c:SiteContent,_cat:Category,s:Service):Seo{
  const facts=[t(s.duration),t(s.price)].filter(Boolean).join(', ');
  const body=t(s.description)||`Book with Emma at ${c.businessName} in ${where(c)}.`;
  return pick({title:s.seoTitle,description:s.seoDescription},`${s.name} in ${where(c)}`,`${s.name}${facts?`: ${facts}`:''}. ${body}`);
}

export function bookSeo(c:SiteContent):Seo{
  const diary=c.bookingMode==='diary';
  return pick(c.pageSeo?.book,diary?'Book an appointment':'Request an appointment',
    diary?`Choose a treatment and book a free time with Emma at ${c.businessName} in ${where(c)}.`
      :'Tell Emma which treatment you would like and when suits you. She checks her diary and comes back to confirm.');
}

export function vouchersSeo(c:SiteContent):Seo{
  return pick(c.pageSeo?.vouchers,'Gift vouchers',t(c.voucherIntro)||`Gift vouchers for treatments at ${c.businessName}.`);
}

export function townSeo(c:SiteContent,town:Town):Seo{
  const names=liveCategories(c).map(x=>x.name);
  return pick(c.pageSeo?.[town.key as SeoPage],`Treatments in ${town.name}`,
    `${c.businessName} in ${town.name}: ${names.slice(0,4).join(', ')}. ${town.address(c)}.`);
}

// Next.js metadata from a Seo line, with the page's own address as canonical.
export function toMetadata(c:SiteContent,seo:Seo,path:string,opts:{image?:string;noindex?:boolean}={}):Metadata{
  const img=photoUrl(opts.image);
  const image=img.startsWith('/api/image/')?`${img}?w=1200`:'/api/brand/share.png';
  return {
    title:seo.custom?{absolute:seo.title}:seo.title,
    description:seo.description,
    alternates:{canonical:path},
    openGraph:{title:seo.title,description:seo.description,url:path,siteName:c.businessName,locale:'en_GB',type:'website',images:[{url:image}]},
    ...(opts.noindex?{robots:{index:false,follow:true}}:{}),
  };
}

export {categoryPath,treatmentPath};
