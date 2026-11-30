'use client';

import { useEffect, useState } from 'react';
import { defaultSiteContent, type SiteContent } from '@/lib/site-content';
import type { Service } from '@/lib/sandbox-data';
import SiteHeader from '../site-header';
import SiteFooter from '../site-footer';
import PageHero from '../page-hero';
import FramedPhoto,{isFramed} from '../framed-photo';

// Fallback photos by category name (used only when no photo has been uploaded).
const images:Record<string,string>={Massage:'/images/room-forest.jpeg','Facials & advanced skin':'/images/lymphflo.png','Lycon waxing':'/images/wax-underarm.jpg','Eyes & lashes':'/images/emma.jpeg',Cryotherapy:'/images/room-shelf.jpeg','Holistic treatments':'/images/room-forest.jpeg'};

// A banner photo for one screen size: zoomed out with a soft fill, or the
// normal edge-to-edge crop at the chosen position.
function BannerLayer({src,x,y,zoom,className}:{src:string;x?:number;y?:number;zoom?:number;className:string}){
  return isFramed(zoom)
    ? <FramedPhoto src={src} x={x} y={y} zoom={zoom} className={className}/>
    : <span className={`banner-cover ${className}`} aria-hidden="true" style={{backgroundImage:`url('${src}')`,backgroundPosition:`${x??50}% ${y??50}%`}}/>;
}

export default function Services(){
  const [content,setContent]=useState<SiteContent>(defaultSiteContent);
  const [active,setActive]=useState(defaultSiteContent.categories[0].name);
  const [selected,setSelected]=useState<Service|null>(null);
  useEffect(()=>{fetch('/api/content').then(r=>r.ok?r.json():null).then(x=>x&&setContent(x)).catch(()=>{})},[]);
  const category=content.categories.find(c=>c.name===active)??content.categories[0];
  if(!category) return null;
  const photoFor=(s:Service)=>s.image||category.image||images[category.name]||'/images/room-forest.jpeg';
  const posFor=(s:Service)=>`center ${s.imagePos??category.imagePos??50}%`;
  return <main className="treatments-app site-lux"><SiteHeader content={content} overlay/>
    <PageHero image={content.servicesHeroImage} label={content.homeMenuEyebrow||'Treatment menu'} title={content.servicesTitle||'Treatments'} alt={`${content.businessName} treatment`}/>
    <nav className="treatment-tabs" aria-label="Treatment categories">{content.categories.map(c=><button key={c.name} className={category.name===c.name?'active':''} onClick={()=>setActive(c.name)}>{c.name}</button>)}</nav>
    <section className="catalogue-list" aria-live="polite">
      {category.banner
        ? <div className="catalogue-intro has-banner is-framed">
            <BannerLayer src={category.banner} x={category.bannerX} y={category.bannerPos} zoom={category.bannerZoom} className="on-desk"/>
            <BannerLayer src={category.banner} x={category.bannerXM??category.bannerX} y={category.bannerPosM??category.bannerPos} zoom={category.bannerZoomM??category.bannerZoom} className="on-phone"/>
            <span className="banner-shade" aria-hidden="true"/><h2>{category.name}</h2><p>{category.short}</p></div>
        : <div className="catalogue-intro"><h2>{category.name}</h2><p>{category.short}</p></div>}
      {category.services.map((service)=><button className="luxury-treatment-card" onClick={()=>setSelected(service)} key={service.name}>
        <span className="treatment-photo" style={{backgroundImage:`url('${photoFor(service)}')`,backgroundPosition:posFor(service)}}/>
        <span className="treatment-copy"><strong>{service.name}</strong>{service.description&&<span className="card-desc">{service.description}</span>}<span className="duration"><i>◷</i> {service.duration}</span><span className="price">{service.price}</span></span><span className="chevron">›</span>
      </button>)}
    </section>
    <aside className="catalogue-help"><p>{content.servicesHelpHeading||'Not sure which treatment is right for you?'}</p><a href={`https://wa.me/44${content.phone.replace(/\D/g,'').replace(/^0/,'')}`}>{content.servicesHelpCta||'Ask Emma'}</a></aside>

    {selected&&<div className="treatment-detail" role="dialog" aria-modal="true" onClick={()=>setSelected(null)}>
      <div className="detail-sheet" onClick={e=>e.stopPropagation()}>
        <button className="detail-close" aria-label="Close" onClick={()=>setSelected(null)}>×</button>
        <div className="detail-photo" style={{backgroundImage:`url('${photoFor(selected)}')`,backgroundPosition:posFor(selected)}}/>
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
