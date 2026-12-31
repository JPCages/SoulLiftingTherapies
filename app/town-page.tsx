import type {Metadata} from 'next';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import {readSiteContent} from '@/lib/db';
import {isAdmin} from '@/lib/auth';
import {publicContent} from '@/lib/site-content';
import {toMetadata,townSeo} from '@/lib/page-seo';
import {categoryPath,entryPrice,liveCategories} from '@/lib/treatments';
import {businessGraph,jsonLd} from '@/lib/schema';
import {siteUrl} from '@/lib/seo';
import {altOf} from '@/lib/images';
import {defaultTownIntro,townByKey,townLive,type TownKey} from '@/lib/towns';
import SiteHeader from './site-header';
import SiteFooter from './site-footer';
import PageHero from './page-hero';
import Salons from './salons';

// A page for one town's salon: address, hours, directions and the treatment
// menu, for people searching for treatments in that town. Public only once
// Emma publishes the town pages; until then she can preview it signed in.
export async function townMetadata(key:TownKey):Promise<Metadata>{
  const c=publicContent(await readSiteContent());
  const t=townByKey(key);
  if(!t.address(c))return {title:'Not found',robots:{index:false}};
  return toMetadata(c,townSeo(c,t),t.path,{image:c.servicesHeroImage,noindex:!townLive(c,t)});
}

export default async function TownPage({town}:{town:TownKey}){
  const c=publicContent(await readSiteContent());
  const t=townByKey(town);
  const live=townLive(c,t);
  if(!t.address(c)||(!live&&!(await isAdmin())))notFound();
  const base=siteUrl();
  const cats=liveCategories(c);
  const intro=t.intro(c)||defaultTownIntro(c,t);
  return <main className="town-page site-lux">
    {base&&live&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:jsonLd(businessGraph(base,c,t))}}/>}
    {!live&&<p className="town-draft">Preview: only you can see this page until you publish the town pages in your Desk (Business &amp; branding).</p>}
    <SiteHeader content={c} overlay/>
    <PageHero image={c.servicesHeroImage} label={c.businessName} title={`Treatments in ${t.name}`} alt={altOf(c,c.servicesHeroImage,`${c.businessName} treatment room`)}/>
    {intro&&<p className="town-intro">{intro}</p>}
    <Salons content={c} only={t.key} heading={`Finding Emma in ${t.name}`}/>
    {cats.length>0&&<section className="town-menu" aria-labelledby="town-menu-h">
      <h2 id="town-menu-h">Treatment menu</h2>
      <ul>{cats.map(cat=>{const from=entryPrice(cat);return <li key={cat.name}><Link href={categoryPath(cats,cat)}><b>{cat.name}</b><span>{cat.short}{from?` ${from}.`:''}</span></Link></li>})}</ul>
      <p className="tp-actions"><a className="primary" href="/book">Book an appointment</a></p>
    </section>}
    <SiteFooter content={c}/>
  </main>;
}
