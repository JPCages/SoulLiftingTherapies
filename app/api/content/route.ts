import {type SiteContent,publicContent} from '@/lib/site-content';
import {readSiteContent,writeSiteContent} from '@/lib/db';
import {isAdmin} from '@/lib/auth';
import {legalGaps} from '@/lib/legal';
import {cleanAlts} from '@/lib/images';

// Public pages get the published view (hidden treatments left out). The portal
// asks for ?all=1 and, being signed in as Emma, gets everything.
export async function GET(request:Request){
  const all=new URL(request.url).searchParams.get('all')==='1'&&await isAdmin();
  const content=await readSiteContent();
  return Response.json(all?content:publicContent(content));
}

export async function PUT(request:Request){
  if(!(await isAdmin()))return Response.json({error:'Admin sign-in required'},{status:401});
  const content=await request.json() as SiteContent;
  if(!content.businessName||!Array.isArray(content.categories))return Response.json({error:'Invalid content'},{status:400});
  // The legal pages only go public once there is nothing left to fill in.
  if(content.legalPublished===true){
    const gaps=[...legalGaps(content.privacyPolicy??''),...legalGaps(content.termsText??'')];
    if(!content.privacyPolicy?.trim()||!content.termsText?.trim())return Response.json({error:'Write both the privacy policy and the terms before publishing them.'},{status:400});
    if(gaps.length)return Response.json({error:`Before the legal pages can go live, fill in: ${gaps.slice(0,4).join('; ')}${gaps.length>4?` and ${gaps.length-4} more`:''}.`},{status:400});
  }
  // Photo descriptions: only real photo addresses, trimmed, of sane length.
  content.imageAlt=cleanAlts(content.imageAlt);
  if(!content.imageAlt)delete content.imageAlt;
  await writeSiteContent(content);
  return Response.json({ok:true});
}
