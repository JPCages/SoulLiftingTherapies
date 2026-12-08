'use client';
import Image from 'next/image';
import type {SiteContent} from '@/lib/site-content';
import {legalLive} from '@/lib/legal';
import {markSrc,isUpload} from '@/lib/brand';

// The same footer on every page. On the app-style pages (treatments, account)
// it is hidden on phones, where the fixed bottom nav already does this job.
export default function SiteFooter({content,desktopOnly=false}:{content:SiteContent;desktopOnly?:boolean}){
  const c=content;
  // Only https links are shown, so a half-typed address never becomes a broken link.
  const ok=(u?:string)=>/^https:\/\/\S+$/.test((u||'').trim());
  const wa=c.phone?.replace(/\D/g,'').replace(/^0/,'44');
  const social=([
    ['Instagram',c.instagramUrl],['Facebook',c.facebookUrl],['TikTok',c.tiktokUrl],
    ['WhatsApp',wa&&wa.length>=11?`https://wa.me/${wa}`:''],['Google reviews',c.reviewsUrl],
  ] as [string,string|undefined][]).filter(([,u])=>ok(u)).map(([l,u])=>[l,(u as string).trim()] as [string,string]);
  return <footer className={desktopOnly?'lux-foot home-foot-desk':'lux-foot'}>
    <div className="lux-in">
      <div className="lux-foot-cols">
        <div className="lux-foot-brand">
          <span className="lux-foot-mark"><Image src={markSrc(c)} unoptimized={isUpload(markSrc(c))} alt="" width={96} height={96}/><b>{c.businessName}</b></span>
          <span className="lux-label lux-label-light">{c.descriptor}</span>
        </div>
        {c.horncastle&&<div><span className="lux-foot-h">Horncastle</span><span>{c.horncastle}</span></div>}
        {c.woodhall&&<div><span className="lux-foot-h">Woodhall Spa</span><span>{c.woodhall}</span></div>}
        <div><span className="lux-foot-h">Get in touch</span>
          {c.phone&&<a href={`tel:${c.phone.replace(/\s/g,'')}`}>{c.phone}</a>}
          {c.email&&<a href={`mailto:${c.email}`}>{c.email}</a>}
          {c.vouchersEnabled&&<a href="/vouchers">Gift vouchers</a>}
        </div>
        {social.length>0&&<div><span className="lux-foot-h">Follow</span>
          {social.map(([label,href])=><a key={label} href={href} target="_blank" rel="noopener">{label}</a>)}
        </div>}
      </div>
      <div className="lux-foot-base"><span>© {new Date().getFullYear()} {c.businessName}</span>{legalLive(c)&&<span className="lux-foot-legal"><a href="/privacy">Privacy policy</a><a href="/terms">Terms</a></span>}</div>
    </div>
  </footer>;
}
