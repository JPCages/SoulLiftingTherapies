// Describing and sizing photos.
//
// Alt text: Emma can describe any photo in the Desk; the words are kept in the
// content document under the photo's address (without its framing), so one
// description follows the photo wherever it is used. Until she writes one, each
// place gives a sensible description from what it shows (the treatment's or
// category's name), so no photo goes out with none.
//
// Size: uploads can be asked for at a smaller width ("…jpg?w=320"), so a 92px
// thumbnail does not download a 1,400px photo.
import {photoUrl} from './frame';
import type {SiteContent} from './site-content';

export function altOf(c:Pick<SiteContent,'imageAlt'>|null|undefined,src:string|undefined,fallback:string):string{
  const url=photoUrl(src);
  const own=url?c?.imageAlt?.[url]?.trim():'';
  return own||fallback;
}

// Widths the image route will make. Anything else is rounded up to one of these,
// so a handful of copies of each photo are made, not one per pixel width.
export const IMAGE_WIDTHS=[160,320,480,800,1200] as const;
export function pickWidth(w:number):number|undefined{
  if(!Number.isFinite(w)||w<=0)return undefined;
  return IMAGE_WIDTHS.find(x=>x>=w);
}

// The address of an upload at a smaller width. Other photos (the ones that ship
// with the site) are returned unchanged.
export function sized(src:string,w?:number):string{
  if(!w||!src.startsWith('/api/image/')||src.includes('?'))return src;
  const pick=pickWidth(w);
  return pick?`${src}?w=${pick}`:src;
}

// Keep only descriptions of real photo addresses, trimmed and of sane length.
export function cleanAlts(map:unknown):Record<string,string>|undefined{
  if(!map||typeof map!=='object')return undefined;
  const out:Record<string,string>={};
  for(const [k,v] of Object.entries(map as Record<string,unknown>)){
    if(typeof v!=='string')continue;
    const key=photoUrl(k), text=v.replace(/\s+/g,' ').trim().slice(0,250);
    if(key&&text&&/^\/(api\/image|images|brand)\//.test(key))out[key]=text;
  }
  return Object.keys(out).length?out:undefined;
}
