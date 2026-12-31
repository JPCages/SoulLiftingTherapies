import type {MetadataRoute} from 'next';
import {siteUrl} from '@/lib/seo';
import {readSiteContent} from '@/lib/db';
import {publicContent} from '@/lib/site-content';
import {legalLive} from '@/lib/legal';
import {categorySlugs,liveCategories,serviceSlugs} from '@/lib/treatments';
import {liveTowns} from '@/lib/towns';

// Read at request time: the menu, vouchers and town pages are Emma's settings,
// not build-time facts.
export const dynamic='force-dynamic';

// The public pages worth finding in search: the main pages, every treatment
// category and treatment, and the town pages once published. Sign-in, account
// and admin are left out.
export default async function sitemap():Promise<MetadataRoute.Sitemap>{
  const base=siteUrl();
  if(!base)return [];
  const raw=await readSiteContent().catch(()=>null);
  const c=raw?publicContent(raw):null;
  const vouchers=c?.vouchersEnabled===true, legal=!!c&&legalLive(c);
  const cats=c?liveCategories(c):[];
  const catSlugs=categorySlugs(cats);
  return [
    {path:'/',priority:1},
    {path:'/services',priority:0.9},
    ...cats.map((_,i)=>({path:`/treatments/${catSlugs[i]}`,priority:0.8})),
    ...cats.flatMap((cat,i)=>serviceSlugs(cat).map(s=>({path:`/treatments/${catSlugs[i]}/${s}`,priority:0.7}))),
    ...(c?liveTowns(c).map(t=>({path:t.path,priority:0.8})):[]),
    {path:'/book',priority:0.6},
    ...(vouchers?[{path:'/vouchers',priority:0.5}]:[]),
    ...(legal?[{path:'/privacy',priority:0.2},{path:'/terms',priority:0.2}]:[]),
  ].map(p=>({url:new URL(p.path,base).toString(),changeFrequency:'monthly' as const,priority:p.priority}));
}
