import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {readSiteContent,readImage} from '@/lib/db';
import {brandFile} from '@/lib/brand';

const TYPES:Record<string,string>={'.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.jpeg':'image/jpeg','.gif':'image/gif'};

// The current logo, icon or sharing picture at a fixed address, so the browser-tab
// icon and link previews follow whatever is uploaded in the Desk.
export async function GET(_req:Request,{params}:{params:Promise<{kind:string}>}){
  const {kind}=await params;
  const k=kind.replace(/\.(png|webp|jpg)$/,'');
  if(k!=='icon'&&k!=='logo'&&k!=='share')return new Response('Not found',{status:404});
  const c=await readSiteContent().catch(()=>null);
  const src=brandFile(c??{},k);
  const headers={'Cache-Control':'public, max-age=300, stale-while-revalidate=86400'};
  if(src.startsWith('/api/image/')){
    const img=await readImage(src.slice('/api/image/'.length)).catch(()=>null);
    if(img)return new Response(new Uint8Array(img.data),{headers:{...headers,'Content-Type':img.mime}});
  }
  const file=src.startsWith('/api/image/')?brandFile({},k):src;
  const data=await readFile(path.join(process.cwd(),'public',file)).catch(()=>null);
  if(!data)return new Response('Not found',{status:404});
  return new Response(new Uint8Array(data),{headers:{...headers,'Content-Type':TYPES[path.extname(file)]??'application/octet-stream'}});
}
