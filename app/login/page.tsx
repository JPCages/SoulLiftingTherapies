'use client';
import {FormEvent,useEffect,useState} from 'react';
import {defaultSiteContent,type SiteContent} from '@/lib/site-content';
import Pic from '../pic';
import SiteHeader from '../site-header';
import SiteFooter from '../site-footer';
import Image from 'next/image';
import {legalLive} from '@/lib/legal';
import {logoSrc,isUpload} from '@/lib/brand';

export default function Login(){
  const [content,setContent]=useState<SiteContent>(defaultSiteContent);
  const [mode,setMode]=useState<'signin'|'register'>('signin');
  const [error,setError]=useState('');const [busy,setBusy]=useState(false);
  useEffect(()=>{fetch('/api/content').then(r=>r.ok?r.json():null).then(x=>x&&setContent(x)).catch(()=>{})},[]);
  // Already signed in: go straight to the account (or Emma's desk) instead of asking again.
  useEffect(()=>{fetch('/api/auth/me').then(r=>r.ok?r.json():null).then(m=>{if(m?.role==='admin')location.replace('/portal');else if(m?.role==='customer')location.replace('/account')}).catch(()=>{})},[]);

  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();setBusy(true);setError('');
    const data=new FormData(e.currentTarget);
    const endpoint=mode==='register'?'/api/auth/register':'/api/auth/login';
    const body=mode==='register'
      ? {name:data.get('name'),email:data.get('email'),password:data.get('password'),agree:data.get('agree')==='on'}
      : {email:data.get('email'),password:data.get('password')};
    const r=await fetch(endpoint,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
    const out=await r.json().catch(()=>({}));
    if(r.ok){location.href=out.role==='admin'?'/portal':'/account';return}
    setError(out.error||'Something went wrong. Please try again.');setBusy(false);
  }

  return <><SiteHeader content={content}/><main className="login site-lux">{content.loginHeroImage&&<div className="login-photo"><Pic src={content.loginHeroImage} alt={`${content.businessName} treatment room`}/></div>}<section>
    <div className="brand-lockup"><span className="brand-mark lg"><Image src={logoSrc(content)} unoptimized={isUpload(logoSrc(content))} alt={content.businessName} width={1200} height={498} priority/></span></div>
    <p className="eyebrow">{content.loginEyebrow}</p>
    <h1>{mode==='register'?'Create your account.':content.loginHeading}</h1>
    <p>{mode==='register'?'Set up your private space for appointments, progress and rewards.':content.loginIntro}</p>
    <div className="login-tabs"><button type="button" className={mode==='signin'?'active':''} onClick={()=>{setMode('signin');setError('')}}>Sign in</button><button type="button" className={mode==='register'?'active':''} onClick={()=>{setMode('register');setError('')}}>Create account</button></div>
    <form onSubmit={submit}>
      {mode==='register'&&<label>Your name<input name="name" type="text" required autoComplete="name"/></label>}
      <label>Email address<input name="email" type="email" required autoComplete="email"/></label>
      <label>Password<input name="password" type="password" required autoComplete={mode==='register'?'new-password':'current-password'} minLength={mode==='register'?8:undefined}/></label>
      {mode==='register'&&legalLive(content)&&<label className="check-line agree"><input type="checkbox" name="agree" required/> <span>I agree to the <a href="/terms" target="_blank">terms</a> and have read the <a href="/privacy" target="_blank">privacy policy</a>.</span></label>}
      {error&&<p className="login-error">{error}</p>}
      <button className="primary" disabled={busy}>{busy?'Please wait…':mode==='register'?'Create account':'Sign in'}</button>
    </form>
    <p className="login-switch">{mode==='signin'?<>New here? <button type="button" onClick={()=>{setMode('register');setError('')}}>Create an account</button></>:<>Already have an account? <button type="button" onClick={()=>{setMode('signin');setError('')}}>Sign in</button></>}</p>
  </section></main><SiteFooter content={content}/></>;
}
