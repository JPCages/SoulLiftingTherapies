// How a photo sits in its space: x / y position (0-100, % across and down) and
// zoom z, where 100 fills the space edge to edge (the normal crop), lower values
// zoom out to show more of the photo on a soft blurred fill (0 = the whole
// photo), and higher values zoom in (200 = twice as close).
// `m` holds different values for phones, where most spaces are a different shape.
export type Frame={x?:number;y?:number;z?:number};
export type FrameSet=Frame&{m?:Frame};

const clamp=(n:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,Math.round(n)));
const num=(s:string|undefined,lo:number,hi:number)=>{if(s===undefined||s==='')return undefined;const n=Number(s);return Number.isFinite(n)?clamp(n,lo,hi):undefined};
const empty=(f?:Frame)=>!f||(f.x===undefined&&f.y===undefined&&f.z===undefined);

// Photos stored as plain text (most of the site) carry their framing after the
// address: "/api/image/abc.jpg#f=40,30,120|60,20,0". The browser ignores
// everything after "#", so old values and other code keep working unchanged.
export function splitFramed(src:string|undefined):{url:string;frame:FrameSet}{
  const s=(src||'').trim();
  const i=s.indexOf('#f=');
  if(i<0)return {url:s,frame:{}};
  const [desk,phone]=s.slice(i+3).split('|');
  const read=(part?:string):Frame=>{const [x,y,z]=(part||'').split(',');return {x:num(x,0,100),y:num(y,0,100),z:num(z,0,200)}};
  const frame:FrameSet=read(desk);
  const m=read(phone);
  if(!empty(m))frame.m=m;
  return {url:s.slice(0,i),frame};
}
export function joinFramed(url:string,frame:FrameSet):string{
  if(!url)return '';
  const part=(f?:Frame)=>[f?.x,f?.y,f?.z].map(v=>v===undefined?'':String(v)).join(',');
  if(empty(frame)&&empty(frame.m))return url;
  return `${url}#f=${part(frame)}${empty(frame.m)?'':'|'+part(frame.m)}`;
}
export const photoUrl=(src?:string)=>splitFramed(src).url;
// The values for one screen size; phones fall back to the computer values.
export function frameFor(fs:FrameSet,phone:boolean):Frame{
  if(!phone)return {x:fs.x,y:fs.y,z:fs.z};
  return {x:fs.m?.x??fs.x,y:fs.m?.y??fs.y,z:fs.m?.z??fs.z};
}
export const sameFrame=(a:Frame,b:Frame)=>a.x===b.x&&a.y===b.y&&a.z===b.z;
