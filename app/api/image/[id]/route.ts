import sharp from 'sharp';
import {readImage} from '@/lib/db';
import {pickWidth} from '@/lib/images';

// Serves an uploaded image by id with long-lived caching. "?w=320" returns it
// resized to that width (rounded up to one of a few set widths), so small
// thumbnails and the round logo don't download the full-size photo. The resized
// copies are kept in memory for a while; the original in the database is never
// changed.
const cache=new Map<string,{mime:string;data:Buffer}>();
let cachedBytes=0;
const CACHE_LIMIT=40*1024*1024;

function remember(key:string,v:{mime:string;data:Buffer}){
  if(cachedBytes+v.data.length>CACHE_LIMIT){cache.clear();cachedBytes=0;}
  cache.set(key,v);cachedBytes+=v.data.length;
}

async function resize(img:{mime:string;data:Buffer},width:number):Promise<{mime:string;data:Buffer}>{
  const pipe=sharp(img.data,{failOn:'none'}).rotate().resize({width,withoutEnlargement:true});
  if(img.mime==='image/png')return {mime:'image/png',data:await pipe.png({palette:true,compressionLevel:9}).toBuffer()};
  if(img.mime==='image/webp')return {mime:'image/webp',data:await pipe.webp({quality:78}).toBuffer()};
  return {mime:'image/jpeg',data:await pipe.jpeg({quality:78,mozjpeg:true}).toBuffer()};
}

export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){
  const {id}=await params;
  if(!/^[A-Za-z0-9.-]+$/.test(id))return new Response('Not found',{status:404});
  const asked=Number(new URL(request.url).searchParams.get('w'));
  const width=asked?pickWidth(asked):undefined;
  const key=width?`${id}@${width}`:'';
  const hit=key?cache.get(key):undefined;
  let out=hit;
  if(!out){
    const img=await readImage(id);
    if(!img)return new Response('Not found',{status:404});
    out=img;
    if(width&&/^image\/(jpeg|png|webp)$/.test(img.mime)){
      try{out=await resize(img,width);remember(key,out);}
      catch(e){console.error('image resize failed',id,e);out=img;}
    }
  }
  return new Response(new Uint8Array(out.data),{headers:{'Content-Type':out.mime,'Cache-Control':'public, max-age=31536000, immutable'}});
}
