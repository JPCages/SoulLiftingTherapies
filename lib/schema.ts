// Business details for Google, in the schema.org form it reads (JSON-LD).
// Everything here is built from what Emma has entered in the Desk: nothing is
// added that she has not written there (no ratings, no price ranges, no claims).
import type {Category,Service} from './sandbox-data';
import type {SiteContent} from './site-content';
import {categoryPath,liveCategories,treatmentPath} from './treatments';
import {TOWNS,postalAddress,townLive,type Town} from './towns';
import {hoursFor,hoursSchema} from './hours';
import {DEFAULT_DESCRIPTION} from './seo';

type Json=Record<string,unknown>;
const abs=(base:URL,path:string)=>new URL(path,base).toString();
const https=(u?:string)=>/^https:\/\/\S+$/.test((u||'').trim())?(u as string).trim():'';

export const businessId=(base:URL)=>abs(base,'/#business');
export const salonId=(base:URL,t:Town)=>abs(base,`/#${t.key}`);

// "£50" -> an exact price; "from £70" -> a minimum price; anything else -> none.
export function priceOf(price:string):Json{
  const p=(price||'').trim();
  const exact=/^£\s*(\d+(?:\.\d{1,2})?)$/.exec(p);
  if(exact)return {price:exact[1],priceCurrency:'GBP'};
  const from=/^from\s*£\s*(\d+(?:\.\d{1,2})?)$/i.exec(p);
  if(from)return {priceSpecification:{'@type':'PriceSpecification',minPrice:from[1],priceCurrency:'GBP'}};
  return {};
}

function offer(base:URL,cats:Category[],cat:Category,s:Service):Json{
  const url=abs(base,treatmentPath(cats,cat,s));
  return {'@type':'Offer',url,...priceOf(s.price),itemOffered:{'@type':'Service',name:s.name,...(s.description?.trim()?{description:s.description.trim()}:{}),url}};
}

function catalogue(base:URL,c:SiteContent):Json{
  const cats=liveCategories(c);
  return {'@type':'OfferCatalog',name:'Treatments',itemListElement:cats.map(cat=>({
    '@type':'OfferCatalog',name:cat.name,url:abs(base,categoryPath(cats,cat)),
    itemListElement:cat.services.map(s=>offer(base,cats,cat,s)),
  }))};
}

function organisation(base:URL,c:SiteContent):Json{
  const sameAs=[c.instagramUrl,c.facebookUrl,c.tiktokUrl].map(https).filter(Boolean);
  return {
    '@type':'Organization','@id':businessId(base),name:c.businessName,url:abs(base,'/'),
    description:(c.seoDescription||'').trim()||DEFAULT_DESCRIPTION,
    logo:abs(base,'/api/brand/icon.png'),image:abs(base,'/api/brand/share.png'),
    ...(c.phone?.trim()?{telephone:c.phone.trim()}:{}),
    ...(c.email?.trim()?{email:c.email.trim()}:{}),
    ...(sameAs.length?{sameAs}:{}),
    hasOfferCatalog:catalogue(base,c),
  };
}

function salon(base:URL,c:SiteContent,t:Town):Json|null{
  const address=t.address(c);
  if(!address)return null;
  const hours=hoursSchema(hoursFor(c,t.name));
  return {
    '@type':'BeautySalon','@id':salonId(base,t),name:`${c.businessName}, ${t.name}`,
    url:abs(base,townLive(c,t)?t.path:'/'),image:abs(base,'/api/brand/share.png'),
    address:postalAddress(address,t.name),
    ...(c.phone?.trim()?{telephone:c.phone.trim()}:{}),
    ...(hours.length?{openingHoursSpecification:hours}:{}),
    parentOrganization:{'@id':businessId(base)},
  };
}

// The business and both salons: for the homepage and the town pages.
export function businessGraph(base:URL,c:SiteContent,only?:Town):Json{
  const salons=(only?[only]:TOWNS).map(t=>salon(base,c,t)).filter(Boolean) as Json[];
  return {'@context':'https://schema.org','@graph':[organisation(base,c),...salons]};
}

export function breadcrumbs(base:URL,items:{name:string;path:string}[]):Json{
  return {'@type':'BreadcrumbList',itemListElement:items.map((it,i)=>({'@type':'ListItem',position:i+1,name:it.name,item:abs(base,it.path)}))};
}

// One treatment's page: the treatment itself, who offers it and where it sits.
export function treatmentGraph(base:URL,c:SiteContent,cat:Category,s:Service):Json{
  const cats=liveCategories(c);
  const url=abs(base,treatmentPath(cats,cat,s));
  const areas=TOWNS.filter(t=>t.address(c)).map(t=>({'@type':'Place',name:t.name}));
  return {'@context':'https://schema.org','@graph':[
    {'@type':'Service',name:s.name,url,serviceType:cat.name,
      ...(s.description?.trim()?{description:s.description.trim()}:{}),
      provider:{'@type':'Organization','@id':businessId(base),name:c.businessName,url:abs(base,'/')},
      ...(areas.length?{areaServed:areas}:{}),
      offers:offer(base,cats,cat,s)},
    breadcrumbs(base,[{name:'Treatments',path:'/services'},{name:cat.name,path:categoryPath(cats,cat)},{name:s.name,path:treatmentPath(cats,cat,s)}]),
  ]};
}

export function categoryGraph(base:URL,c:SiteContent,cat:Category):Json{
  const cats=liveCategories(c);
  return {'@context':'https://schema.org','@graph':[
    breadcrumbs(base,[{name:'Treatments',path:'/services'},{name:cat.name,path:categoryPath(cats,cat)}]),
  ]};
}

// JSON for a <script type="application/ld+json">, with "<" escaped so text in a
// treatment name can never close the script tag.
export const jsonLd=(data:Json)=>JSON.stringify(data).replace(/</g,'\\u003c');
