import {describe,expect,it} from 'vitest';
import {withDefaults,type SiteContent} from '@/lib/site-content';
import {allTreatmentPaths,categoryPath,clip,findCategory,findTreatment,slugify,treatmentPath,liveCategories,townsLine} from '@/lib/treatments';
import {altOf,cleanAlts,pickWidth,sized} from '@/lib/images';
import {clock,fromDiary,hoursLines,hoursSchema,shownHours,validHours} from '@/lib/hours';
import {businessGraph,jsonLd,priceOf,treatmentGraph} from '@/lib/schema';
import {postalAddress,defaultTownIntro,townByKey,townLive,liveTowns} from '@/lib/towns';
import {categorySeo,servicesSeo,toMetadata,treatmentSeo,vouchersSeo} from '@/lib/page-seo';

const base=new URL('https://www.example.co.uk');
const site=(over:Partial<SiteContent>={})=>withDefaults(over);

describe('treatment addresses',()=>{
  it('makes readable slugs',()=>{
    expect(slugify('Facials & advanced skin')).toBe('facials-and-advanced-skin');
    expect(slugify("Men's back/chest wax")).toBe('mens-back-chest-wax');
    expect(slugify('Superfacial – Hydrate')).toBe('superfacial-hydrate');
    expect(slugify('Hair rejuvenation course of 6')).toBe('hair-rejuvenation-course-of-6');
    expect(slugify('£££')).toBe('treatment');
  });
  it('finds every category and treatment by its address, and keeps repeats apart',()=>{
    const c=site({categories:[{name:'Waxing',short:'',services:[{name:'Lip wax',price:'£10',duration:'15 minutes'},{name:'Lip wax',price:'£12',duration:'20 minutes'}]},{name:'Empty',short:'',services:[]}]});
    const cats=liveCategories(c);
    expect(cats.map(x=>x.name)).toEqual(['Waxing']);
    const [a,b]=cats[0].services;
    expect(treatmentPath(cats,cats[0],a)).toBe('/treatments/waxing/lip-wax');
    expect(treatmentPath(cats,cats[0],b)).toBe('/treatments/waxing/lip-wax-2');
    expect(findTreatment(c,'waxing','lip-wax-2')?.service.price).toBe('£12');
    expect(findCategory(c,'empty')).toBeUndefined();
    expect(allTreatmentPaths(c)).toEqual(['/treatments/waxing','/treatments/waxing/lip-wax','/treatments/waxing/lip-wax-2']);
  });
  it('covers the whole coded menu with unique addresses',()=>{
    const paths=allTreatmentPaths(site());
    expect(new Set(paths).size).toBe(paths.length);
    expect(paths.length).toBeGreaterThan(50);
    for(const p of paths)expect(p).toMatch(/^\/treatments\/[a-z0-9-]+(\/[a-z0-9-]+)?$/);
  });
  it('clips descriptions at a word',()=>{
    const long='word '.repeat(60);
    const out=clip(long);
    expect(out.length).toBeLessThanOrEqual(155);
    expect(out.endsWith('…')).toBe(true);
    expect(clip('Short line.')).toBe('Short line.');
  });
});

describe('photos',()=>{
  it('uses Emma’s description first, then the place’s own',()=>{
    const c={imageAlt:{'/api/image/a.jpg':'Emma at work'}};
    expect(altOf(c,'/api/image/a.jpg#f=10,20,30','Fallback')).toBe('Emma at work');
    expect(altOf(c,'/api/image/b.jpg','Fallback')).toBe('Fallback');
    expect(altOf(undefined,'','Fallback')).toBe('Fallback');
  });
  it('asks for uploads at one of a few widths only',()=>{
    expect(pickWidth(100)).toBe(160);
    expect(pickWidth(481)).toBe(800);
    expect(pickWidth(5000)).toBeUndefined();
    expect(sized('/api/image/a.jpg',240)).toBe('/api/image/a.jpg?w=320');
    expect(sized('/images/room.jpeg',240)).toBe('/images/room.jpeg');
    expect(sized('/api/image/a.jpg')).toBe('/api/image/a.jpg');
  });
  it('keeps only real photo addresses in the description list',()=>{
    expect(cleanAlts({'/api/image/a.jpg#f=1,2,3':'  A  room ','https://evil.example/x.jpg':'no','/images/b.jpeg':'',x:5})).toEqual({'/api/image/a.jpg':'A room'});
    expect(cleanAlts(null)).toBeUndefined();
  });
});

describe('opening hours',()=>{
  const rows=[{day:2,location:'Horncastle',open:'17:00',close:'20:00'},{day:2,location:'Horncastle',open:'09:30',close:'15:00'},{day:0,location:'Horncastle',open:'10:00',close:'12:00'},{day:3,location:'Horncastle',open:'15:00',close:'09:00'},{day:9,location:'Horncastle',open:'09:00',close:'10:00'}];
  it('drops broken rows and orders the week from Monday',()=>{
    const v=validHours(rows);
    expect(v.map(h=>`${h.day} ${h.open}`)).toEqual(['2 09:30','2 17:00','0 10:00']);
  });
  it('writes hours the UK way',()=>{
    expect(clock('09:30')).toBe('9.30am');
    expect(clock('15:00')).toBe('3pm');
    expect(clock('12:00')).toBe('12pm');
    expect(hoursLines(validHours(rows))).toEqual(['Tuesday 9.30am–3pm, 5pm–8pm','Sunday 10am–12pm']);
  });
  it('gives Google only the day-by-day hours',()=>{
    expect(hoursSchema(validHours(rows))[0]).toEqual({'@type':'OpeningHoursSpecification',dayOfWeek:'https://schema.org/Tuesday',opens:'09:30',closes:'15:00'});
    const text=site({horncastleHours:'Tues 9-3'});
    expect(shownHours(text,'Horncastle')).toEqual(['Tues 9-3']);
    expect(shownHours(site({horncastleHours:'Tues 9-3',openingHours:rows}),'Horncastle')[0]).toBe('Tuesday 9.30am–3pm, 5pm–8pm');
  });
  it('can start from the diary hours',()=>{
    expect(fromDiary({diaryHours:[{day:4,location:'Woodhall Spa',start:'09:00',end:'13:00'}]})).toEqual([{day:4,location:'Woodhall Spa',open:'09:00',close:'13:00'}]);
  });
});

describe('business details for Google',()=>{
  it('reads prices without inventing any',()=>{
    expect(priceOf('£50')).toEqual({price:'50',priceCurrency:'GBP'});
    expect(priceOf('£13.50')).toEqual({price:'13.50',priceCurrency:'GBP'});
    expect(priceOf('from £70')).toEqual({priceSpecification:{'@type':'PriceSpecification',minPrice:'70',priceCurrency:'GBP'}});
    expect(priceOf('Ask Emma')).toEqual({});
  });
  it('splits a salon address',()=>{
    expect(postalAddress('Coco Hair & Beauty, 25 Bull Ring, Horncastle, LN9 5HU','Horncastle')).toEqual({'@type':'PostalAddress',streetAddress:'Coco Hair & Beauty, 25 Bull Ring',addressLocality:'Horncastle',addressRegion:'Lincolnshire',postalCode:'LN9 5HU',addressCountry:'GB'});
    expect(postalAddress('Ashlex Hair & Beauty, Tattershall Road, Woodhall Spa, Lincolnshire, LN10 6QJ','Woodhall Spa').streetAddress).toBe('Ashlex Hair & Beauty, Tattershall Road');
  });
  it('describes the business and both salons from the Desk only',()=>{
    const c=site({openingHours:[{day:2,location:'Horncastle',open:'09:30',close:'15:00'}],instagramUrl:'https://instagram.com/x',facebookUrl:'not a link'});
    const g=businessGraph(base,c) as {'@graph':Record<string,unknown>[]};
    const [org,horn,wood]=g['@graph'];
    expect(org['@type']).toBe('Organization');
    expect(org.sameAs).toEqual(['https://instagram.com/x']);
    expect(horn['@type']).toBe('BeautySalon');
    expect(horn.openingHoursSpecification).toHaveLength(1);
    expect(wood.openingHoursSpecification).toBeUndefined();
    const text=JSON.stringify(g);
    for(const word of ['aggregateRating','review','priceRange'])expect(text).not.toContain(word);
  });
  it('describes one treatment with its price and breadcrumbs',()=>{
    const c=site();
    const cat=liveCategories(c)[0], s=cat.services[0];
    const g=treatmentGraph(base,c,cat,s) as {'@graph':Record<string,unknown>[]};
    expect(g['@graph'][0]).toMatchObject({'@type':'Service',name:s.name,url:`https://www.example.co.uk${treatmentPath(liveCategories(c),cat,s)}`});
    expect(g['@graph'][1]['@type']).toBe('BreadcrumbList');
  });
  it('cannot be broken out of its script tag',()=>{
    expect(jsonLd({name:'</script><b>'})).not.toContain('</script>');
  });
});

describe('titles and descriptions',()=>{
  it('builds them from the content and uses Emma’s own when written',()=>{
    const c=site();
    const cat=liveCategories(c)[0];
    expect(categorySeo(c,cat)).toMatchObject({title:'Massage in Horncastle & Woodhall Spa',custom:false});
    expect(categorySeo(c,{...cat,seoTitle:'Massage in Horncastle',seoDescription:'Mine'})).toMatchObject({title:'Massage in Horncastle',description:'Mine',custom:true});
    expect(treatmentSeo(c,cat,cat.services[0]).description).toContain(cat.services[0].price);
    expect(servicesSeo(c).description.length).toBeLessThanOrEqual(155);
  });
  it('keeps the vouchers page out of Google while vouchers are off',()=>{
    const c=site({vouchersEnabled:false});
    expect(toMetadata(c,vouchersSeo(c),'/vouchers',{noindex:true}).robots).toEqual({index:false,follow:true});
  });
  it('names only the towns with a salon address',()=>{
    expect(townsLine(site({woodhall:''}))).toBe('Horncastle');
  });
  it('gives every category and treatment page a canonical address',()=>{
    const c=site();
    const cats=liveCategories(c);
    expect(toMetadata(c,categorySeo(c,cats[1]),categoryPath(cats,cats[1])).alternates).toEqual({canonical:'/treatments/facials-and-advanced-skin'});
  });
});

describe('town pages',()=>{
  it('stay off until published, and only for salons with an address',()=>{
    const off=site();
    expect(liveTowns(off)).toEqual([]);
    const on=site({townPagesLive:true,woodhall:''});
    expect(liveTowns(on).map(t=>t.key)).toEqual(['horncastle']);
    expect(townLive(on,townByKey('woodhall'))).toBe(false);
  });
  it('start with words made only from Desk facts',()=>{
    expect(defaultTownIntro(site(),townByKey('horncastle'))).toBe('Soul Lifting Therapies treatments in Horncastle, with Emma at Coco Hair & Beauty, 25 Bull Ring, Horncastle, LN9 5HU.');
  });
});

import {checklistStatus,emptyAnswers} from '@/lib/checklist';
describe('launch to-do list',()=>{
  it('asks for day-by-day hours and the town pages',()=>{
    const before=Object.fromEntries(checklistStatus(site({horncastleHours:'Tues 9-3'}),emptyAnswers()).map(i=>[i.id,i]));
    expect(before.hours.done).toBe(false);
    expect(before.towns.done).toBe(false);
    const after=Object.fromEntries(checklistStatus(site({townPagesLive:true,openingHours:[{day:2,location:'Horncastle',open:'09:30',close:'15:00'},{day:3,location:'Woodhall Spa',open:'09:30',close:'15:00'}]}),emptyAnswers()).map(i=>[i.id,i]));
    expect(after.hours.done).toBe(true);
    expect(after.towns.done).toBe(true);
  });
});
