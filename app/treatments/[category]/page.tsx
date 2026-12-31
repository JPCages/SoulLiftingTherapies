import type {Metadata} from 'next';
import {notFound} from 'next/navigation';
import {readSiteContent} from '@/lib/db';
import {publicContent} from '@/lib/site-content';
import {categorySeo,toMetadata} from '@/lib/page-seo';
import {categoryPath,findCategory,liveCategories} from '@/lib/treatments';
import {categoryGraph,jsonLd} from '@/lib/schema';
import {siteUrl} from '@/lib/seo';
import TreatmentsView from '../treatments-view';

// One category's own page (/treatments/massage): the menu opened on that
// category, with its own title and description for Google.
export const dynamic='force-dynamic';
type P={params:Promise<{category:string}>};

export async function generateMetadata({params}:P):Promise<Metadata>{
  const {category:slug}=await params;
  const c=publicContent(await readSiteContent());
  const cat=findCategory(c,slug);
  if(!cat)return {title:'Not found',robots:{index:false}};
  return toMetadata(c,categorySeo(c,cat),categoryPath(liveCategories(c),cat),{image:cat.banner||cat.image});
}

export default async function CategoryPage({params}:P){
  const {category:slug}=await params;
  const c=publicContent(await readSiteContent());
  const cat=findCategory(c,slug);
  if(!cat)notFound();
  const base=siteUrl();
  return <>
    {base&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:jsonLd(categoryGraph(base,c,cat))}}/>}
    <TreatmentsView content={c} initial={cat.name} title={cat.name} label={c.servicesTitle||'Treatments'}/>
  </>;
}
