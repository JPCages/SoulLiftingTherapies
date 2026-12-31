import FramedPhoto from './framed-photo';
import {splitFramed,frameFor,sameFrame,type Frame,type FrameSet} from '@/lib/frame';
import {sized} from '@/lib/images';

// Any photo on the site, framed the way Emma set it in her desk. The framing
// comes from the address itself ("…jpg#f=…") or, for photos with their own
// framing fields, from `frame`. With no framing set the photo renders exactly as
// before (the page's own CSS decides the crop).
// `w`: the widest the photo is shown, in CSS pixels; uploads are then fetched at
// about twice that (for sharp phone screens) instead of full size.
// `alt`: what the photo shows, for Google and screen readers (see lib/images.ts).
function Layer({url,f,className,alt,only}:{url:string;f:Frame;className?:string;alt:string;only?:'desk'|'phone'}){
  const cls=[className,only?`only-${only}`:''].filter(Boolean).join(' ');
  const z=f.z??100;
  if(z<100)return <span className={`${cls} pic-framed`.trim()} role={alt?'img':undefined} aria-label={alt||undefined}><FramedPhoto src={url} x={f.x} y={f.y} zoom={z}/></span>;
  const set=f.x!==undefined||f.y!==undefined||z!==100;
  const pos=`${f.x??50}% ${f.y??50}%`;
  return <img className={cls||undefined} src={url} alt={alt} style={set?{objectFit:'cover',objectPosition:pos,...(z>100?{transform:`scale(${z/100})`,transformOrigin:pos}:{})}:undefined}/>;
}

export default function Pic({src,frame,className,alt='',w}:{src?:string;frame?:FrameSet;className?:string;alt?:string;w?:number}){
  const {url:raw,frame:own}=splitFramed(src);
  if(!raw)return null;
  const url=sized(raw,w?w*2:undefined);
  const fs:FrameSet=frame??own;
  const desk=frameFor(fs,false),phone=frameFor(fs,true);
  if(sameFrame(desk,phone))return <Layer url={url} f={desk} className={className} alt={alt}/>;
  return <><Layer url={url} f={desk} className={className} alt={alt} only="desk"/><Layer url={url} f={phone} className={className} alt="" only="phone"/></>;
}
