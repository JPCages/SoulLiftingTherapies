'use client';

import {useState} from 'react';
import type {SiteContent} from '@/lib/site-content';
import type {Category,Service} from '@/lib/sandbox-data';
import {categoryPath,liveCategories,treatmentPath} from '@/lib/treatments';
import {altOf} from '@/lib/images';
import SiteHeader from '../site-header';
import SiteFooter from '../site-footer';
import PageHero from '../page-hero';
import Pic from '../pic';

// Fallback photos by category name (used only when no photo has been uploaded).
const images:Record<string,string>={Massage:'/images/room-forest.jpeg','Facials & advanced skin':'/images/lymphflo.png','Lycon waxing':'/images/wax-underarm.jpg','Eyes & lashes':'/images/emma.jpeg',Cryotherapy:'/images/room-shelf.jpeg','Holistic treatments':'/images/room-forest.jpeg'};

// The treatment menu. The page around it is built on the server with Emma's
// live menu, so the words and prices are in the page Google receives. The
// category tabs and treatment cards are real links (to each category's and each
// treatment's own page); for a visitor they switch tab and open the detail sheet
// in place, as before, without leaving the page.
export default function TreatmentsView({content,initial,title,label}:{content:SiteContent;initial?:string;title:string;label:string}){
  const cats=liveCategories(content);
  const [active,setActive]=useState(initial??cats[0]?.name);
  const [selected,setSelected]=useState<Service|null>(null);
  const category=cats.find(c=>c.name===active)??cats[0];
  if(!category)return <main className="treatments-app site-lux"><SiteHeader content={content} overlay/><PageHero image={content.servicesHeroImage} label={label} title={title} alt={altOf(content,content.servicesHeroImage,`${content.businessName} treatment room`)}/><SiteFooter content={content}/></main>;
  const pick=(c:Category)=>(e:React.MouseEvent)=>{
    if(e.metaKey||e.ctrlKey||e.shiftKey||e.button!==0)return;
    e.preventDefault();setActive(c.name);
    history.replaceState(null,'',categoryPath(cats,c));
  };
  // Words over the banner photo: the old all-or-nothing switch, or name and description separately.
  const hideName=!!(category.bannerTextHidden||category.bannerHideName), hideShort=!!(category.bannerTextHidden||category.bannerHideShort);
  const photoFor=(s:Service)=>s.image||category.image||images[category.name]||'/images/room-forest.jpeg';
  // A treatment's own photo uses its own framing; the category photo uses the category's.
  const frameFor=(s:Service)=>s.image?{x:s.imageX,y:s.imagePos,z:s.imageZoom,m:{x:s.imageXM,y:s.imagePosM,z:s.imageZoomM}}:category.image?{x:category.imageX,y:category.imagePos,z:category.imageZoom,m:{x:category.imageXM,y:category.imagePosM,z:category.imageZoomM}}:{};
  const photoAlt=(s:Service)=>altOf(content,photoFor(s),s.image?s.name:`${category.name} at ${content.businessName}`);
  return <main className="treatments-app site-lux"><SiteHeader content={content} overlay/>
    <PageHero image={content.servicesHeroImage} label={label} title={title} alt={altOf(content,content.servicesHeroImage,`${content.businessName} treatment room`)}/>
    <nav className="treatment-tabs" aria-label="Treatment categories">{cats.map(c=><a key={c.name} href={categoryPath(cats,c)} className={category.name===c.name?'active':''} aria-current={category.name===c.name?'page':undefined} onClick={pick(c)}>{c.name}</a>)}</nav>
    <section className="catalogue-list" aria-live="polite">
      {category.banner
        ? <div className={hideName&&hideShort?'catalogue-intro has-banner is-framed no-text':'catalogue-intro has-banner is-framed'}>
            <Pic className="banner-pic" src={category.banner} w={1180} alt={altOf(content,category.banner,'')} frame={{x:category.bannerX,y:category.bannerPos,z:category.bannerZoom,m:{x:category.bannerXM,y:category.bannerPosM,z:category.bannerZoomM}}}/>
            {!(hideName&&hideShort)&&<span className="banner-shade" aria-hidden="true"/>}
            {hideName&&<h2 className="sr-only">{category.name}</h2>}
            {/* Hidden words keep their space, so the banner keeps the size and framing Emma set. */}
            <h2 className={hideName?'banner-word-hidden':undefined} aria-hidden={hideName||undefined}>{category.name}</h2>
            <p className={hideShort?'banner-word-hidden':undefined} aria-hidden={hideShort||undefined}>{category.short}</p></div>
        : <div className="catalogue-intro"><h2>{category.name}</h2><p>{category.short}</p></div>}
      {category.services.map((service)=><a className="luxury-treatment-card" href={treatmentPath(cats,category,service)} onClick={e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.button!==0)return;e.preventDefault();setSelected(service)}} key={service.name}>
        <span className="treatment-photo"><Pic src={photoFor(service)} w={240} alt={photoAlt(service)} frame={frameFor(service)}/></span>
        <span className="treatment-copy"><h3 className="treatment-name">{service.name}</h3>{service.description&&<span className="card-desc">{service.description}</span>}<span className="duration"><i>◷</i> {service.duration}</span><span className="price">{service.price}</span></span><span className="chevron">›</span>
      </a>)}
    </section>
    <aside className="catalogue-help"><p>{content.servicesHelpHeading||'Not sure which treatment is right for you?'}</p><a href={`https://wa.me/44${content.phone.replace(/\D/g,'').replace(/^0/,'')}`}>{content.servicesHelpCta||'Ask Emma'}</a></aside>

    {selected&&<div className="treatment-detail" role="dialog" aria-modal="true" aria-label={selected.name} onClick={()=>setSelected(null)}>
      <div className="detail-sheet" onClick={e=>e.stopPropagation()}>
        <button className="detail-close" aria-label="Close" onClick={()=>setSelected(null)}>×</button>
        <div className="detail-photo"><Pic src={photoFor(selected)} w={560} alt={photoAlt(selected)} frame={frameFor(selected)}/></div>
        <div className="detail-body">
          <p className="detail-cat">{category.name}</p>
          <h2>{selected.name}</h2>
          <div className="detail-meta"><span><i>◷</i> {selected.duration}</span><span className="price">{selected.price}</span></div>
          {selected.description&&<p className="detail-desc">{selected.description}</p>}
          {selected.note&&<p className="detail-note"><b>Please note:</b> {selected.note}</p>}
          <a className="primary" href={`/book?treatment=${encodeURIComponent(selected.name)}`}>Book this treatment</a>
        </div>
      </div>
    </div>}

    <SiteFooter content={content}/>
  </main>;
}
