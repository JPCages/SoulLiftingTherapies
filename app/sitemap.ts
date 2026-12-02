import type {MetadataRoute} from 'next';
import {siteUrl} from '@/lib/seo';
import {readSiteContent} from '@/lib/db';
import {legalLive} from '@/lib/legal';

// Read at request time: whether vouchers are on is Emma's setting, not a build-time fact.
export const dynamic='force-dynamic';

// The public pages worth finding in search. Sign-in, account and admin are left out.
export default async function sitemap():Promise<MetadataRoute.Sitemap>{
  const base=siteUrl();
  if(!base)return [];
  const c=await readSiteContent().catch(()=>null);
  const vouchers=c?.vouchersEnabled===true, legal=!!c&&legalLive(c);
  return [
    {path:'/',priority:1},
    {path:'/services',priority:0.9},
    {path:'/book',priority:0.7},
    ...(vouchers?[{path:'/vouchers',priority:0.6}]:[]),
    ...(legal?[{path:'/privacy',priority:0.2},{path:'/terms',priority:0.2}]:[]),
  ].map(p=>({url:new URL(p.path,base).toString(),changeFrequency:'monthly' as const,priority:p.priority}));
}
