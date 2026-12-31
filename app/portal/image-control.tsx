'use client';
import Pic from '../pic';
import {splitFramed,joinFramed,type FrameSet} from '@/lib/frame';
import {createContext,useContext,useRef,useState} from 'react';

// Alt text: what a photo shows, in a few words, for Google and for people using
// screen readers. Kept in the content document by photo address (lib/images.ts),
// so every photo control in the Desk gets a box for it.
export const AltContext=createContext<{get:(url:string)=>string;set:(url:string,alt:string)=>void}|null>(null);
function AltField({image,label}:{image:string;label:string}){
 const ctx=useContext(AltContext);
 const url=splitFramed(image).url;
 if(!ctx||!url)return null;
 const v=ctx.get(url);
 return <label className="img-alt">Describe this {label} <small>(for Google and screen readers, e.g. “Emma giving a back massage in the Horncastle room”)</small>
  <input value={v} maxLength={250} placeholder="What does the photo show?" onChange={e=>ctx.set(url,e.target.value)}/>
 </label>;
}

// Compress an image in the browser so uploads stay small and fast.
export function compress(file:File,maxDim=1400,quality=0.72):Promise<string>{
 return new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onerror=()=>reject(new Error('Could not read the file'));
  reader.onload=()=>{
   const img=new Image();
   img.onerror=()=>reject(new Error('That file is not a valid image'));
   img.onload=()=>{
    const scale=Math.min(1,maxDim/Math.max(img.width,img.height));
    const w=Math.round(img.width*scale),h=Math.round(img.height*scale);
    const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
    const ctx=canvas.getContext('2d');
    if(!ctx){reject(new Error('Image processing is unavailable'));return}
    ctx.drawImage(img,0,0,w,h);
    resolve(canvas.toDataURL('image/jpeg',quality));
   };
   img.src=reader.result as string;
  };
  reader.readAsDataURL(file);
 });
}

// Compress, upload and return the stored image URL. Throws with a readable message.
export async function uploadImage(file:File):Promise<string>{
 const dataUrl=await compress(file);
 const r=await fetch('/api/upload',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({dataUrl})});
 const out=await r.json().catch(()=>({}));
 if(!r.ok)throw new Error(out.error||'Image upload failed');
 return out.url as string;
}

type Frame={pos?:number;x?:number;zoom?:number};
type FrameSetters={onPos?:(n:number)=>void;onX?:(n:number)=>void;onZoom?:(n:number|undefined)=>void};
// One photo slot. When `phone` is given, the framing can be set separately for
// computers and phones (the banner is a different shape on each); the phone
// values start the same as the computer ones until changed.
export function ImageControl({image,label,busy,onFile,onClear,wide,pos,onPos,x,onX,zoom,onZoom,phone,onReset}:{image?:string;label:string;busy:boolean;onFile:(f:File|undefined)=>void;onClear:()=>void;wide?:boolean;phone?:Frame&FrameSetters&{onReset?:()=>void};onReset?:()=>void}&Frame&FrameSetters){
 const input=useRef<HTMLInputElement>(null);
 const [device,setDevice]=useState<'desk'|'phone'>('desk');
 const onPhone=!!phone&&device==='phone';
 const f:Frame=onPhone?{pos:phone!.pos??pos,x:phone!.x??x,zoom:phone!.zoom??zoom}:{pos,x,zoom};
 const set:FrameSetters=onPhone?phone!:{onPos,onX,onZoom};
 const p=f.pos??50;
 const thumb=['img-thumb',wide?'wide':'',phone?(onPhone?'is-phone':'is-desk'):''].filter(Boolean).join(' ');
 return <div className="img-control">
  <div className={thumb}>{!image&&<span>No image</span>}{image&&<Pic src={image} frame={{x:f.x,y:f.pos,z:f.zoom}} className="img-thumb-pic"/>}</div>
  <div className="img-actions">
   <input ref={input} type="file" accept="image/*" hidden onChange={e=>{onFile(e.target.files?.[0]);e.target.value=''}}/>
   <button type="button" className="img-btn" disabled={busy} onClick={()=>input.current?.click()}>{busy?'Uploading…':image?`Change ${label}`:`Upload ${label}`}</button>
   {image&&<button type="button" className="img-btn ghost" disabled={busy} onClick={onClear}>Remove</button>}
   {image&&<AltField image={image} label={label}/>}
   {image&&phone&&<div className="img-device-row">
    <span className="img-device-label">Adjusting for:</span>
    <div className="img-device" role="radiogroup" aria-label={`Adjust the ${label} for`}>
     <button type="button" role="radio" aria-checked={device==='desk'} className={device==='desk'?'active':''} onClick={()=>setDevice('desk')}><span aria-hidden="true">💻</span> Laptop</button>
     <button type="button" role="radio" aria-checked={device==='phone'} className={device==='phone'?'active':''} onClick={()=>setDevice('phone')}><span aria-hidden="true">📱</span> Mobile</button>
    </div>
    <p className="img-device-hint">{onPhone?<>Changes now only affect <b>mobile</b>. Laptop stays as it is.{phone.onReset&&<> <button type="button" className="img-reset" onClick={phone.onReset}>Make mobile the same as laptop</button></>}</>:<>Changes now only affect <b>laptop and computer</b> screens. Tap Mobile to set phones separately.</>}</p>
   </div>}
   {image&&set.onPos&&<div className="img-pos"><label>Up / down</label><input type="range" min={0} max={100} value={p} onChange={e=>set.onPos!(Number(e.target.value))} aria-label={`Move the ${label} up or down`}/></div>}
   {image&&(set.onX||set.onZoom)&&<div className="img-frame">
    {set.onX&&<label>Left / right<input type="range" min={0} max={100} value={f.x??50} onChange={e=>set.onX!(Number(e.target.value))} aria-label={`Move the ${label} left or right`}/></label>}
    {set.onZoom&&<label>Size <small>whole</small><input type="range" min={0} max={200} value={f.zoom??100} onChange={e=>{const n=Number(e.target.value);set.onZoom!(Math.abs(n-100)<=3?(onPhone?100:undefined):n)}} aria-label={`Make the ${label} bigger or smaller`} list="zoom-marks"/><small>close-up</small></label>}
    {set.onZoom&&<datalist id="zoom-marks"><option value="0"/><option value="100"/><option value="200"/></datalist>}
    {(f.x!==undefined||f.pos!==undefined||f.zoom!==undefined)&&!onPhone&&onReset&&<button type="button" className="img-reset" onClick={onReset}>Reset laptop</button>}
   </div>}
  </div>
 </div>;
}



// A photo kept as plain text (homepage photos, page banners, the sign-in photo):
// its framing travels with it ("…jpg#f=…"), so every photo on the site gets the
// same controls: Computer / Phone, Up / down, Left / right and Size.
export function FramedImageField({value,onChange,label,busy,onFile,wide=true}:{value?:string;onChange:(v:string)=>void;label:string;busy:boolean;onFile:(f:File|undefined)=>void;wide?:boolean}){
  const {url,frame}=splitFramed(value);
  const put=(next:FrameSet)=>onChange(joinFramed(url,next));
  const m=frame.m??{};
  return <ImageControl wide={wide} image={value||undefined} label={label} busy={busy} onFile={onFile} onClear={()=>onChange('')}
    pos={frame.y} x={frame.x} zoom={frame.z}
    onPos={n=>put({...frame,y:n})} onX={n=>put({...frame,x:n})} onZoom={n=>put({...frame,z:n})}
    onReset={()=>put({m:frame.m})}
    phone={{pos:m.y,x:m.x,zoom:m.z,onPos:n=>put({...frame,m:{...m,y:n}}),onX:n=>put({...frame,m:{...m,x:n}}),onZoom:n=>put({...frame,m:{...m,z:n}}),onReset:()=>put({...frame,m:undefined})}}/>;
}
