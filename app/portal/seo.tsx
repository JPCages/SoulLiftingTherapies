'use client';
// Search & sharing in the Desk: how every page shows in Google, the opening
// hours given to Google, and the town pages. Each title and description shows a
// Google-style preview and a character count, and falls back to wording built
// from the page's own content until Emma writes her own.
import type {Category,Service} from '@/lib/sandbox-data';
import type {OpeningHours,SeoPage,SiteContent} from '@/lib/site-content';
import {bookSeo,categorySeo,servicesSeo,titleSuffix,townSeo,treatmentSeo,vouchersSeo,type Seo} from '@/lib/page-seo';
import {DEFAULT_DESCRIPTION,DEFAULT_TITLE,siteUrl} from '@/lib/seo';
import {categoryPath,liveCategories,treatmentPath} from '@/lib/treatments';
import {DAY_NAMES,fromDiary,hoursLines,validHours} from '@/lib/hours';
import {TOWNS,defaultTownIntro} from '@/lib/towns';

type Set=React.Dispatch<React.SetStateAction<SiteContent>>;
const TITLE_MAX=60, DESC_MAX=155;

function Count({n,max}:{n:number;max:number}){
  return <small className={n>max?'seo-count is-over':'seo-count'}>{n} / {max}{n>max?' — Google will cut this short':''}</small>;
}

// One page's Google line: title + description inputs over a preview of the result.
export function SeoFields({title,description,onTitle,onDescription,fallback,suffix,path}:{title?:string;description?:string;onTitle:(v:string)=>void;onDescription:(v:string)=>void;fallback:Seo;suffix:string;path:string}){
  const shownTitle=(title||'').trim()||`${fallback.title}${fallback.custom?'':suffix}`;
  const shownDesc=(description||'').trim()||fallback.description;
  return <div className="seo-fields">
    <label>Title in Google <input value={title??''} placeholder={`${fallback.title}${fallback.custom?'':suffix}`} onChange={e=>onTitle(e.target.value)}/><Count n={shownTitle.length} max={TITLE_MAX}/></label>
    <label>Line under it <textarea rows={2} value={description??''} placeholder={fallback.description} onChange={e=>onDescription(e.target.value)}/><Count n={shownDesc.length} max={DESC_MAX}/></label>
    <div className="seo-preview" aria-label="How it may look in Google">
      <span className="seo-preview-url">{siteUrl()?.host??''}{path}</span>
      <span className="seo-preview-title">{shownTitle}</span>
      <span className="seo-preview-desc">{shownDesc}</span>
    </div>
    <p className="hint">Leave blank to use the wording shown in grey. Name the treatment and the town; write it for a person, not a list of keywords.</p>
  </div>;
}

// The Google fields for one category or treatment, tucked under "Google listing".
export function CategorySeo({content,cat,onChange}:{content:SiteContent;cat:Category;onChange:(p:Partial<Category>)=>void}){
  const cats=liveCategories(content);
  const base={...cat,seoTitle:undefined,seoDescription:undefined};
  return <details className="seo-more"><summary>Google listing for this category</summary>
    <SeoFields title={cat.seoTitle} description={cat.seoDescription} onTitle={v=>onChange({seoTitle:v||undefined})} onDescription={v=>onChange({seoDescription:v||undefined})}
      fallback={categorySeo(content,base)} suffix={titleSuffix(content)} path={cats.includes(cat)?categoryPath(cats,cat):'/treatments/…'}/>
  </details>;
}
export function TreatmentSeo({content,cat,s,onChange}:{content:SiteContent;cat:Category;s:Service;onChange:(p:Partial<Service>)=>void}){
  const cats=liveCategories(content);
  const base={...s,seoTitle:undefined,seoDescription:undefined};
  return <details className="seo-more"><summary>Google listing for this treatment</summary>
    <SeoFields title={s.seoTitle} description={s.seoDescription} onTitle={v=>onChange({seoTitle:v||undefined})} onDescription={v=>onChange({seoDescription:v||undefined})}
      fallback={treatmentSeo(content,cat,base)} suffix={titleSuffix(content)} path={cats.includes(cat)&&cat.services.includes(s)?treatmentPath(cats,cat,s):'/treatments/…'}/>
  </details>;
}

// Business & branding → Search & sharing: every main page in one place.
export function SearchSharing({content,setContent}:{content:SiteContent;setContent:Set}){
  const suffix=titleSuffix(content);
  const page=(k:SeoPage)=>content.pageSeo?.[k]??{};
  const setPage=(k:SeoPage,p:{title?:string;description?:string})=>setContent(c=>({...c,pageSeo:{...c.pageSeo,[k]:{...c.pageSeo?.[k],...p}}}));
  const blank={...content,pageSeo:undefined};
  const rows:{k:SeoPage;label:string;path:string;fallback:Seo}[]=[
    {k:'services',label:'Treatments page',path:'/services',fallback:servicesSeo(blank)},
    {k:'book',label:'Booking page',path:'/book',fallback:bookSeo(blank)},
    ...(content.vouchersEnabled?[{k:'vouchers' as SeoPage,label:'Gift vouchers page',path:'/vouchers',fallback:vouchersSeo(blank)}]:[]),
    ...(content.townPagesLive?TOWNS.filter(t=>t.address(content)).map(t=>({k:t.key as SeoPage,label:`${t.name} page`,path:t.path,fallback:townSeo(blank,t)})):[]),
  ];
  return <div className="admin-card admin-fields" id="search-sharing"><h2 className="wide">Search &amp; sharing</h2>
    <p className="hint wide">How each page appears in Google before anyone clicks. Each treatment and category has its own under Treatments → open a category → Google listing.</p>
    <details className="seo-more wide" open><summary>Homepage</summary>
      <SeoFields title={content.seoTitle} description={content.seoDescription} onTitle={v=>setContent(c=>({...c,seoTitle:v}))} onDescription={v=>setContent(c=>({...c,seoDescription:v}))}
        fallback={{title:DEFAULT_TITLE,description:DEFAULT_DESCRIPTION,custom:true}} suffix={suffix} path="/"/>
    </details>
    {rows.map(r=><details className="seo-more wide" key={r.k}><summary>{r.label}</summary>
      <SeoFields title={page(r.k).title} description={page(r.k).description} onTitle={v=>setPage(r.k,{title:v||undefined})} onDescription={v=>setPage(r.k,{description:v||undefined})} fallback={r.fallback} suffix={suffix} path={r.path}/>
    </details>)}
  </div>;
}

// Opening hours, day by day for each salon: shown on the site and given to Google.
export function OpeningHoursEditor({content,setContent}:{content:SiteContent;setContent:Set}){
  const rows=content.openingHours??[];
  const set=(next:OpeningHours[])=>setContent(c=>({...c,openingHours:next}));
  const diary=fromDiary(content);
  const towns=TOWNS.filter(t=>t.address(content));
  return <div className="admin-card admin-fields" id="opening-hours"><h2 className="wide">Opening hours</h2>
    <p className="hint wide">Add a line for each day you are at each salon (two lines for a split day). These are shown on the website and given to Google. While none are added, the hours you typed above are shown instead and Google is given none.</p>
    {towns.map(t=><div className="wide hours-salon" key={t.key}><h3>{t.name}</h3>
      {rows.map((h,i)=>h.location!==t.name?null:<div className="hours-row" key={i}>
        <select aria-label="Day" value={h.day} onChange={e=>set(rows.map((x,j)=>j===i?{...x,day:Number(e.target.value)}:x))}>{[1,2,3,4,5,6,0].map(d=><option key={d} value={d}>{DAY_NAMES[d]}</option>)}</select>
        <input type="time" aria-label="Opens" value={h.open} onChange={e=>set(rows.map((x,j)=>j===i?{...x,open:e.target.value}:x))}/>
        <span>to</span>
        <input type="time" aria-label="Closes" value={h.close} onChange={e=>set(rows.map((x,j)=>j===i?{...x,close:e.target.value}:x))}/>
        <button type="button" className="img-btn ghost" onClick={()=>set(rows.filter((_,j)=>j!==i))}>Remove</button>
        {h.close<=h.open&&<small className="seo-count is-over">Closing time must be after opening time</small>}
      </div>)}
      <button type="button" className="img-btn" onClick={()=>set([...rows,{day:2,location:t.name,open:'09:30',close:'17:00'}])}>＋ Add a day at {t.name}</button>
      {validHours(rows).some(h=>h.location===t.name)&&<p className="hint">Shows as: {hoursLines(validHours(rows).filter(h=>h.location===t.name)).join(' · ')}</p>}
    </div>)}
    {diary.length>0&&<p className="wide"><button type="button" className="img-btn ghost" onClick={()=>{if(!rows.length||confirm('Replace these hours with your Diary working hours?'))set(diary)}}>Copy my Diary working hours</button> <small className="hint">Then check them: your opening hours may differ from the hours you take bookings.</small></p>}
  </div>;
}

// The town pages: publish switch, the opening words for each, and a preview link.
export function TownPagesCard({content,setContent}:{content:SiteContent;setContent:Set}){
  const towns=TOWNS.filter(t=>t.address(content));
  if(!towns.length)return null;
  return <div className="admin-card admin-fields" id="town-pages"><h2 className="wide">Town pages</h2>
    <p className="hint wide">A page for each salon ({towns.map(t=>t.path).join(' and ')}) with its address, hours, directions and your treatment menu, so people searching for treatments in that town can find you. Read each one, change the opening words if you like, then publish.</p>
    {towns.map(t=><label className="wide" key={t.key}>Opening words for {t.name}
      <textarea rows={3} value={(t.key==='horncastle'?content.townIntroHorncastle:content.townIntroWoodhall)??''} placeholder={defaultTownIntro(content,t)}
        onChange={e=>setContent(c=>({...c,[t.key==='horncastle'?'townIntroHorncastle':'townIntroWoodhall']:e.target.value}))}/>
      <a className="text-link" href={t.path} target="_blank" rel="noopener">Preview the {t.name} page ↗</a>
    </label>)}
    <label className="wide toggle"><input type="checkbox" checked={content.townPagesLive===true} onChange={e=>setContent(c=>({...c,townPagesLive:e.target.checked}))}/> Publish the town pages (they go live and are added to Google&rsquo;s list when you press Save &amp; publish)</label>
  </div>;
}
