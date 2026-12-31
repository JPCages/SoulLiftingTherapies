import type {Metadata} from 'next';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import {readSiteContent} from '@/lib/db';
import {publicContent} from '@/lib/site-content';
import {toMetadata,treatmentSeo} from '@/lib/page-seo';
import {categoryPath,findTreatment,liveCategories,treatmentPath} from '@/lib/treatments';
import {jsonLd,treatmentGraph} from '@/lib/schema';
import {siteUrl} from '@/lib/seo';
import {altOf} from '@/lib/images';
import SiteHeader from '../../../site-header';
import SiteFooter from '../../../site-footer';
import Pic from '../../../pic';
import Salons from '../../../salons';

// One treatment's own page (/treatments/facials-and-advanced-skin/dermaplaning-facial):
// everything Emma has written about it, so it can be found in Google on its own.
export const dynamic='force-dynamic';
type P={params:Promise<{category:string;treatment:string}>};

export async function generateMetadata({params}:P):Promise<Metadata>{
  const {category,treatment}=await params;
  const c=publicContent(await readSiteContent());
  const hit=findTreatment(c,category,treatment);
  if(!hit)return {title:'Not found',robots:{index:false}};
  return toMetadata(c,treatmentSeo(c,hit.category,hit.service),treatmentPath(liveCategories(c),hit.category,hit.service),{image:hit.service.image||hit.category.image});
}

export default async function TreatmentPage({params}:P){
  const {category,treatment}=await params;
  const c=publicContent(await readSiteContent());
  const hit=findTreatment(c,category,treatment);
  if(!hit)notFound();
  const {category:cat,service:s}=hit;
  const cats=liveCategories(c);
  const base=siteUrl();
  const photo=s.image||cat.image;
  const frame=s.image?{x:s.imageX,y:s.imagePos,z:s.imageZoom,m:{x:s.imageXM,y:s.imagePosM,z:s.imageZoomM}}:{x:cat.imageX,y:cat.imagePos,z:cat.imageZoom,m:{x:cat.imageXM,y:cat.imagePosM,z:cat.imageZoomM}};
  const others=cat.services.filter(x=>x!==s);
  return <main className="treatment-page site-lux">
    {base&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:jsonLd(treatmentGraph(base,c,cat,s))}}/>}
    <SiteHeader content={c}/>
    <nav className="tp-crumbs" aria-label="You are here">
      <Link href="/services">{c.servicesTitle||'Treatments'}</Link><span aria-hidden="true">›</span>
      <Link href={categoryPath(cats,cat)}>{cat.name}</Link><span aria-hidden="true">›</span>
      <span aria-current="page">{s.name}</span>
    </nav>
    <article className="tp">
      {photo&&<div className="tp-photo"><Pic src={photo} w={600} frame={frame} alt={altOf(c,photo,s.image?s.name:`${cat.name} at ${c.businessName}`)}/></div>}
      <div className="tp-body">
        <p className="detail-cat">{cat.name}</p>
        <h1>{s.name}</h1>
        <div className="detail-meta">{s.duration&&<span><i>◷</i> {s.duration}</span>}{s.price&&<span className="price">{s.price}</span>}</div>
        {s.description?.trim()&&<p className="detail-desc">{s.description}</p>}
        {s.note?.trim()&&<p className="detail-note"><b>Please note:</b> {s.note}</p>}
        <div className="tp-actions">
          <a className="primary" href={`/book?treatment=${encodeURIComponent(s.name)}`}>Book this treatment</a>
          <Link className="lux-textlink" href={categoryPath(cats,cat)}>All {cat.name} treatments</Link>
        </div>
      </div>
    </article>
    <Salons content={c}/>
    {others.length>0&&<section className="tp-more" aria-labelledby="tp-more-h">
      <h2 id="tp-more-h">More {cat.name} treatments</h2>
      <ul>{others.map(o=><li key={o.name}><Link href={treatmentPath(cats,cat,o)}><span>{o.name}</span><span className="tp-more-price">{o.price}</span></Link></li>)}</ul>
    </section>}
    <SiteFooter content={c}/>
  </main>;
}
