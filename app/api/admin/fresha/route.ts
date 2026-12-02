import {isAdmin} from '@/lib/auth';
import {freshaStatus,linkFresha,unlinkFresha,feedToken,freshaBusy} from '@/lib/fresha';
import {siteUrl} from '@/lib/seo';

async function guard(){
  if(!(await isAdmin()))return Response.json({error:'Admin sign-in required'},{status:401});
  if(!process.env.DATABASE_URL)return Response.json({error:'Database not configured'},{status:503});
  return null;
}
const feedUrl=async(renew=false)=>{const path=`/api/diary/feed/${await feedToken(renew)}.ics`;const base=siteUrl();return base?new URL(path,base).toString():path};

// Where Emma's Fresha link stands, and the website's own link for Fresha to import.
// The Fresha link itself is never sent back: it is a private address.
export async function GET(){
  const no=await guard();if(no)return no;
  const s=await freshaStatus();
  return Response.json({...s,feedUrl:await feedUrl()});
}
export async function PUT(request:Request){
  const no=await guard();if(no)return no;
  const b=await request.json().catch(()=>({})) as {url?:string;check?:boolean};
  if(b.check){const r=await freshaBusy(true);const s=await freshaStatus();return Response.json({...s,ok:r.ok})}
  const r=await linkFresha(String(b.url||''));
  if(!r.ok)return Response.json({error:r.error},{status:400});
  return Response.json({ok:true,count:r.count,...await freshaStatus()});
}
export async function POST(){ // a new private link (the old one stops working)
  const no=await guard();if(no)return no;
  return Response.json({feedUrl:await feedUrl(true)});
}
export async function DELETE(){
  const no=await guard();if(no)return no;
  await unlinkFresha();
  return Response.json({ok:true});
}
