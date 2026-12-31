// Web addresses for the treatment menu: one page per category and one per
// treatment, so each can be found in Google on its own. Addresses are made from
// the names Emma gives them in the Desk, so a new treatment gets its page with
// no extra step. Renaming a treatment changes its address.
import type {Category,Service} from './sandbox-data';
import type {SiteContent} from './site-content';

export function slugify(name:string):string{
  return name.toLowerCase()
    .normalize('NFKD').replace(/[\u0300-\u036f]/g,'')
    .replace(/&/g,' and ').replace(/£/g,'').replace(/['’]/g,'')
    .replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')||'treatment';
}

// Slugs for a list of names, unique within the list (a repeat gets -2, -3...).
function uniqueSlugs(names:string[]):string[]{
  const seen=new Map<string,number>();
  return names.map(n=>{
    const base=slugify(n);
    const k=(seen.get(base)??0)+1;
    seen.set(base,k);
    return k===1?base:`${base}-${k}`;
  });
}

export const categorySlugs=(cats:Category[])=>uniqueSlugs(cats.map(c=>c.name));
export const serviceSlugs=(cat:Category)=>uniqueSlugs(cat.services.map(s=>s.name));

export function categoryPath(cats:Category[],cat:Category):string{
  const i=cats.indexOf(cat);
  return `/treatments/${categorySlugs(cats)[i<0?0:i]}`;
}
export function treatmentPath(cats:Category[],cat:Category,s:Service):string{
  const i=cat.services.indexOf(s);
  return `${categoryPath(cats,cat)}/${serviceSlugs(cat)[i<0?0:i]}`;
}

// Categories with at least one treatment on show: an empty category has no page.
export const liveCategories=(c:SiteContent)=>c.categories.filter(x=>x.services.length>0);

export function findCategory(c:SiteContent,slug:string):Category|undefined{
  const cats=liveCategories(c);
  const i=categorySlugs(cats).indexOf(slug);
  return i<0?undefined:cats[i];
}
export function findTreatment(c:SiteContent,catSlug:string,slug:string):{category:Category;service:Service}|undefined{
  const category=findCategory(c,catSlug);
  if(!category)return undefined;
  const i=serviceSlugs(category).indexOf(slug);
  return i<0?undefined:{category,service:category.services[i]};
}

// Every public treatment address, for the sitemap.
export function allTreatmentPaths(c:SiteContent):string[]{
  const cats=liveCategories(c);
  return cats.flatMap(cat=>[categoryPath(cats,cat),...cat.services.map(s=>treatmentPath(cats,cat,s))]);
}

// "Horncastle & Woodhall Spa" from whichever salon addresses are filled in.
export function townsLine(c:SiteContent):string{
  const t=[c.horncastle?.trim()&&'Horncastle',c.woodhall?.trim()&&'Woodhall Spa'].filter(Boolean) as string[];
  return t.join(' & ');
}

// Lowest standalone price in a category ("From £13.50"). Add-ons are skipped:
// a £10 add-on is not the entry price for facials.
export function entryPrice(cat:Category):string{
  const found:number[]=[];
  for(const s of cat.services){
    if(/add[- ]on/i.test(s.name))continue;
    const m=/£\s*([\d.]+)/.exec(s.price||'');
    if(m)found.push(parseFloat(m[1]));
  }
  if(!found.length)return '';
  const low=Math.min(...found);
  return `From £${Number.isInteger(low)?low:low.toFixed(2)}`;
}

// A description for Google, at most `max` characters, cut at a word.
export function clip(text:string,max=155):string{
  const t=text.replace(/\s+/g,' ').trim();
  if(t.length<=max)return t;
  const cut=t.slice(0,max-1);
  return `${cut.slice(0,cut.lastIndexOf(' ')>40?cut.lastIndexOf(' '):cut.length).replace(/[,.;:\s]+$/,'')}…`;
}
