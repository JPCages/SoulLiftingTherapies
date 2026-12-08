'use client';
import {useRef,useState} from 'react';
import NextImage from 'next/image';
import type {SiteContent} from '@/lib/site-content';
import {logoSrc,markSrc,shareSrc} from '@/lib/brand';

// Read an image and shrink it to fit `maxDim`, keeping transparency (PNG) for logos
// and icons. SVG files are turned into a PNG here, so no SVG is ever stored.
function prepare(file:File,maxDim:number,keepAlpha:boolean):Promise<string>{
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onerror=()=>reject(new Error('Could not read the file'));
    reader.onload=()=>{
      const img=new Image();
      img.onerror=()=>reject(new Error('That file is not an image this browser can open. Try a PNG or JPG.'));
      img.onload=()=>{
        const w0=img.naturalWidth||img.width||maxDim, h0=img.naturalHeight||img.height||maxDim;
        const scale=Math.min(1,maxDim/Math.max(w0,h0));
        const canvas=document.createElement('canvas');canvas.width=Math.round(w0*scale);canvas.height=Math.round(h0*scale);
        const ctx=canvas.getContext('2d');if(!ctx){reject(new Error('Image processing is unavailable'));return}
        if(!keepAlpha){ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height)}
        ctx.drawImage(img,0,0,canvas.width,canvas.height);
        resolve(keepAlpha?canvas.toDataURL('image/png'):canvas.toDataURL('image/jpeg',0.85));
      };
      img.src=reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

type Key='brandLogo'|'brandMark'|'brandShareImage';
const SLOTS:{key:Key;title:string;hint:string;max:number;alpha:boolean;shape:'wide'|'round'|'share'}[]=[
  {key:'brandLogo',title:'Logo',hint:'Your full logo with the name. Shown on the sign-in page. Best as a PNG with a see-through background, at least 1200 pixels wide.',max:1600,alpha:true,shape:'wide'},
  {key:'brandMark',title:'Icon',hint:'A square version of your logo, shown in a circle in the top bar, the footer and your customers’ app, and as the little icon in browser tabs and on phone home screens. Square, at least 512 × 512 pixels.',max:768,alpha:true,shape:'round'},
  {key:'brandShareImage',title:'Picture when your website is shared',hint:'Shown when someone shares your website on WhatsApp, Facebook and similar. Landscape, ideally 1200 × 630 pixels. Apps keep their old copy for a while, so a change can take a few days to show there.',max:1200,alpha:false,shape:'share'},
];

export default function BrandFields({content,setContent}:{content:SiteContent;setContent:(f:(c:SiteContent)=>SiteContent)=>void}){
  const [busy,setBusy]=useState<Key|''>('');
  const [msg,setMsg]=useState('');
  const inputs=useRef<Partial<Record<Key,HTMLInputElement|null>>>({});
  const current=(k:Key)=>k==='brandLogo'?logoSrc(content):k==='brandMark'?markSrc(content):shareSrc(content);

  async function choose(slot:typeof SLOTS[number],file?:File){
    if(!file)return;
    setBusy(slot.key);setMsg('Uploading…');
    try{
      const dataUrl=await prepare(file,slot.max,slot.alpha);
      const r=await fetch('/api/upload',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({dataUrl})});
      const out=await r.json().catch(()=>({}));
      if(!r.ok)throw new Error(out.error||'Upload failed');
      setContent(c=>({...c,[slot.key]:out.url}));
      setMsg(`${slot.title} added. Press Save & publish to put it on the website.`);
    }catch(e){setMsg(e instanceof Error?e.message:'Upload failed')}
    finally{setBusy('')}
  }

  return <div className="admin-card brand-card"><h2>Your branding</h2>
    <p className="hint">Your logo, icon and sharing picture. Changes go live when you press <b>Save &amp; publish</b>, and can be undone.</p>
    {SLOTS.map(slot=>{
      const src=current(slot.key), own=!!content[slot.key];
      return <div className="brand-slot" key={slot.key}>
        <div className={`brand-preview brand-${slot.shape}`}>
          <NextImage src={src} alt={`${slot.title} preview`} width={slot.shape==='round'?120:480} height={slot.shape==='round'?120:slot.shape==='share'?252:200} unoptimized/>
        </div>
        <div className="brand-text">
          <b>{slot.title}</b>{!own&&<span className="brand-tag">Original</span>}
          <p className="hint">{slot.hint}</p>
          <div className="alert-actions">
            <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden ref={el=>{inputs.current[slot.key]=el}} onChange={e=>{choose(slot,e.target.files?.[0]);e.target.value=''}}/>
            <button type="button" className="img-btn" disabled={busy!==''} onClick={()=>inputs.current[slot.key]?.click()}>{busy===slot.key?'Uploading…':own?'Change':'Upload'}</button>
            {own&&<button type="button" className="img-btn ghost" disabled={busy!==''} onClick={()=>{setContent(c=>({...c,[slot.key]:undefined}));setMsg(`${slot.title}: back to the original. Press Save & publish.`)}}>Use the original</button>}
          </div>
        </div>
      </div>;
    })}
    {msg&&<p className="cust-msg">{msg}</p>}
    <p className="hint">Your business name and the line under it are set above. Colours and fonts are part of the website design: ask JP if they need to change.</p>
  </div>;
}
