'use client';
import {formatWhen} from '@/lib/reply';
import Pic from '../pic';
import {useEffect,useRef,useState} from 'react';
import {defaultSiteContent,type SiteContent} from '@/lib/site-content';
import {rewardStatus} from '@/lib/loyalty';
import SiteHeader from '../site-header';
import SiteFooter from '../site-footer';
import Image from 'next/image';
import DeleteAccount from './delete-account';
import {legalLive} from '@/lib/legal';
import {markSrc,isUpload} from '@/lib/brand';

type MyRequest={id:number;treatment:string;location:string;status:'new'|'offered'|'confirmed'|'declined'|'held'|'cancelled';created_at:string;appointment_at?:string|null;deposit_status?:'due'|'paid'|null;deposit_token?:string|null};
type MyCourse={id:number;title:string;sessions_total:number;sessions_used:number;expires_on:string|null};
type Me={role:'admin'|'customer'|null;name?:string;points?:number;requests?:MyRequest[];courses?:MyCourse[]};
// How each request reads to the customer. Emma marks these on her desk.
const STATUS_TEXT:Record<MyRequest['status'],string>={new:'Waiting for Emma',offered:'Emma has replied',confirmed:'Confirmed',declined:'Emma could not fit this in',held:'Waiting for your deposit',cancelled:'Cancelled'};

export default function Account(){
  const [content,setContent]=useState<SiteContent>(defaultSiteContent);
  const [me,setMe]=useState<Me|undefined>(undefined);
  const input=useRef<HTMLInputElement>(null);
  const [photos,setPhotos]=useState<string[]>([]);
  useEffect(()=>{fetch('/api/content').then(r=>r.ok?r.json():null).then(x=>x&&setContent(x)).catch(()=>{})},[]);
  useEffect(()=>{fetch('/api/auth/me').then(r=>r.json()).then((m:Me)=>{setMe(m);if(!m.role)location.href='/login'}).catch(()=>setMe({role:null}))},[]);
  const addPhotos=(files:FileList|null)=>{
    if(!files)return;
    Array.from(files).forEach(file=>{const reader=new FileReader();reader.onload=()=>setPhotos(p=>[...p,reader.result as string]);reader.readAsDataURL(file)});
  };
  const signOut=async()=>{await fetch('/api/auth/logout',{method:'POST'});location.href='/';};
  if(me===undefined||!me.role) return <main className="account site-lux"><SiteHeader content={content} desktopOnly/><section className="account-hero"><p className="subtle">Loading…</p></section></main>;
  const feelings=content.feelings&&content.feelings.length?content.feelings:defaultSiteContent.feelings!;
  const name=me.name||content.accountName;
  const loyaltyOn=content.loyaltyEnabled!==false;
  const status=rewardStatus(me.points??0,content.loyaltyRewardPoints??40);
  const rewardText=content.loyaltyRewardText||'reward';
  const pct=Math.min(100,Math.round((status.progress/status.threshold)*100));
  const loyaltyMsg=status.rewardsReady>0
    ? `Reward ready: ${rewardText} — ask Emma to redeem it at your next visit.`
    : `${status.toNext} ${status.toNext===1?'point':'points'} until your ${rewardText}.`;
  return <main className="account site-lux"><SiteHeader content={content} desktopOnly onSignOut={signOut}/><header className="apphead"><span className="brand-mark emblem" style={{width:38,height:38}}><Image src={markSrc(content)} unoptimized={isUpload(markSrc(content))} alt="" width={76} height={76} style={{height:38,width:38}}/></span><b>{content.businessName}</b><button className="signout" onClick={signOut}>Sign out</button></header><section className="account-hero has-pic"><Pic className="account-hero-pic" src={content.accountHeroImage||defaultSiteContent.accountHeroImage}/><span className="account-hero-shade" aria-hidden="true"/><p>{content.accountGreeting}</p><h1>{name}</h1><p className="subtle">{content.accountSubtitle}</p></section><section className="feeling"><h2>{content.feelingHeading}</h2><div className="feeling-grid">{feelings.map((f,i)=><a key={i} href={`/book?feeling=${encodeURIComponent(f.label)}`}>{f.icon}<span>{f.label}</span></a>)}</div></section><section className={content.wellbeingEnabled?"account-grid":"account-grid solo"}><article className="appointment"><p className="label">{content.appointmentLabel}</p>{me.requests&&me.requests.length>0?<><b>Your requests</b><ul className="my-requests">{me.requests.map(r=><li key={r.id}><span>{r.treatment}<small>{r.location} · {new Date(r.created_at).toLocaleDateString('en-GB',{day:'numeric',month:'short'})}</small></span><em className={'my-req-'+r.status}>{r.status==='confirmed'&&r.appointment_at?formatWhen(r.appointment_at):STATUS_TEXT[r.status]}{r.deposit_status==='paid'&&<small> · Deposit paid</small>}{r.deposit_status==='due'&&r.deposit_token&&<a className="my-req-pay" href={`/pay/${r.deposit_token}`}>Pay deposit</a>}</em></li>)}</ul></>:<><b>{content.appointmentHeading}</b><h3>{content.appointmentEmpty}</h3><p>{content.appointmentHint}</p></>}<a href="/book">{content.appointmentCta}</a></article>{content.wellbeingEnabled&&<article className="score"><p className="label">{content.wellbeingLabel}</p><strong>—</strong><span>{content.wellbeingHint}</span></article>}</section>{me.courses&&me.courses.length>0&&<section className="my-courses"><p className="label">Your courses</p>{me.courses.map(c=>{const left=c.sessions_total-c.sessions_used;return <div className="my-course" key={c.id}><b>{c.title}</b><span>{left>0?`${left} of ${c.sessions_total} sessions left`:'All sessions used'}{c.expires_on?` · use by ${new Date(c.expires_on+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})}`:''}</span><div className="points-bar"><span style={{width:`${Math.round(c.sessions_used/c.sessions_total*100)}%`}}/></div></div>})}</section>}<section className="points"><div><p className="label">{content.pointsLabel}</p><strong>{me.points??0} <small>points</small></strong>{loyaltyOn?<><p>{loyaltyMsg}</p><div className={status.rewardsReady>0?'points-bar ready':'points-bar'}><span style={{width:`${status.rewardsReady>0?100:pct}%`}}/></div></>:<p>{content.pointsIntro}</p>}</div><span>✦</span></section>{content.journeyEnabled&&<><section className="journey"><h2>{content.journeyHeading}</h2><p>{content.journeyIntro}</p>
    {photos.length>0&&<div className="journey-photos">{photos.map((src,i)=><div key={i} className="journey-photo"><img src={src} alt={`Progress photo ${i+1}`}/><button aria-label="Remove photo" onClick={()=>setPhotos(p=>p.filter((_,j)=>j!==i))}>×</button></div>)}</div>}
    <input ref={input} type="file" accept="image/*" multiple hidden onChange={e=>{addPhotos(e.target.files);e.target.value=''}}/>
    <button className="photo-add" onClick={()=>input.current?.click()}>＋ Add a private progress photo</button>
    {photos.length>0&&<p className="journey-note">These photos stay on this device only for now. Saving them to your account is coming soon.</p>}
  </section></>}<DeleteAccount privacyLive={legalLive(content)}/><nav className="bottomnav"><a href="/account">⌂<span>Home</span></a><a href="/services">♧<span>Treatments</span></a><a href="/account">✦<span>Rewards</span></a><a href="/book">▣<span>Bookings</span></a><button className="navbtn" onClick={signOut}>♙<span>Sign out</span></button></nav><SiteFooter content={content} desktopOnly/></main>;
}
