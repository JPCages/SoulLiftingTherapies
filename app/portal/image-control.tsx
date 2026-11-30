'use client';
import FramedPhoto,{isFramed} from '../framed-photo';
import {useRef} from 'react';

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

export function ImageControl({image,label,busy,onFile,onClear,wide,pos,onPos,x,onX,zoom,onZoom}:{image?:string;label:string;busy:boolean;onFile:(f:File|undefined)=>void;onClear:()=>void;wide?:boolean;pos?:number;onPos?:(n:number)=>void;x?:number;onX?:(n:number)=>void;zoom?:number;onZoom?:(n:number|undefined)=>void}){
 const input=useRef<HTMLInputElement>(null);
 const p=pos??50;
 return <div className="img-control">
  <div className={wide?'img-thumb wide':'img-thumb'} style={image&&!isFramed(zoom)?{backgroundImage:`url('${image}')`,backgroundPosition:`${x??50}% ${p}%`}:undefined}>{!image&&<span>No image</span>}{image&&isFramed(zoom)&&<FramedPhoto src={image} x={x} y={p} zoom={zoom}/>}</div>
  <div className="img-actions">
   <input ref={input} type="file" accept="image/*" hidden onChange={e=>{onFile(e.target.files?.[0]);e.target.value=''}}/>
   <button type="button" className="img-btn" disabled={busy} onClick={()=>input.current?.click()}>{busy?'Uploading…':image?`Change ${label}`:`Upload ${label}`}</button>
   {image&&<button type="button" className="img-btn ghost" disabled={busy} onClick={onClear}>Remove</button>}
   {image&&onPos&&<div className="img-pos"><label>Position</label><input type="range" min={0} max={100} value={p} onChange={e=>onPos(Number(e.target.value))}/></div>}
   {image&&(onX||onZoom)&&<div className="img-frame">
    {onX&&<label>Left / right<input type="range" min={0} max={100} value={x??50} onChange={e=>onX(Number(e.target.value))} aria-label={`Move the ${label} left or right`}/></label>}
    {onZoom&&<label>Zoom <small>whole photo</small><input type="range" min={0} max={100} value={zoom??100} onChange={e=>{const n=Number(e.target.value);onZoom(n>=100?undefined:n)}} aria-label={`Zoom the ${label}`}/><small>fill</small></label>}
   </div>}
  </div>
 </div>;
}
