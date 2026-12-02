import {notFound} from 'next/navigation';
import {readSiteContent} from '@/lib/db';
import {publicContent} from '@/lib/site-content';
import {legalBlocks,inlinePieces,legalLive} from '@/lib/legal';
import SiteHeader from './site-header';
import SiteFooter from './site-footer';

const Inline=({text}:{text:string})=><>{inlinePieces(text).map((p,i)=>p.bold?<b key={i}>{p.text}</b>:<span key={i}>{p.text}</span>)}</>;

// The privacy policy or terms, as the owner wrote them in the Desk. Not shown at
// all until they are published (no half-finished policy is ever public).
export default async function LegalPage({which}:{which:'privacy'|'terms'}){
  const c=publicContent(await readSiteContent());
  if(!legalLive(c))notFound();
  const text=(which==='privacy'?c.privacyPolicy:c.termsText)??'';
  return <><SiteHeader content={c}/><main className="legal-page site-lux"><article>
    <p className="eyebrow">{c.businessName}</p>
    <h1>{which==='privacy'?'Privacy policy':'Terms and conditions'}</h1>
    {legalBlocks(text).map((b,i)=>b.kind==='h'?<h2 key={i}>{b.text}</h2>:b.kind==='ul'?<ul key={i}>{b.items!.map((x,j)=><li key={j}><Inline text={x}/></li>)}</ul>:<p key={i}><Inline text={b.text!}/></p>)}
    <p className="legal-other">{which==='privacy'?<a href="/terms">Terms and conditions</a>:<a href="/privacy">Privacy policy</a>}</p>
  </article></main><SiteFooter content={c}/></>;
}
