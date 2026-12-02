'use client';
import {useEffect,useState} from 'react';
import type {SiteContent} from '@/lib/site-content';
import {draftPrivacy,draftTerms,fillAnswers,legalGaps,ANSWER_TOKENS} from '@/lib/legal';

// Privacy policy and terms. JP (or Emma) starts from the draft, pulls in Emma's
// answers from her To do list, fills any gaps left, then publishes. Nothing goes
// public while a gap remains; the server checks this too.
export default function LegalEditor({content,setContent}:{content:SiteContent;setContent:(f:(c:SiteContent)=>SiteContent)=>void}){
  const [answers,setAnswers]=useState<Record<string,string>>({});
  const [msg,setMsg]=useState('');
  useEffect(()=>{fetch('/api/admin/checklist').then(r=>r.ok?r.json():null).then(d=>d?.answers?.privacy&&setAnswers(d.answers.privacy)).catch(()=>{})},[]);
  const answered=ANSWER_TOKENS.filter(k=>answers[k]?.trim()).length;
  const privacy=content.privacyPolicy??'', terms=content.termsText??'';
  const pGaps=legalGaps(privacy), tGaps=legalGaps(terms);
  const ready=!!privacy.trim()&&!!terms.trim()&&pGaps.length===0&&tGaps.length===0;
  const live=content.legalPublished===true;

  const start=()=>{setContent(c=>({...c,privacyPolicy:c.privacyPolicy?.trim()?c.privacyPolicy:draftPrivacy(c),termsText:c.termsText?.trim()?c.termsText:draftTerms(c)}));setMsg('Draft added. Fill in the gaps, then Save & publish.')};
  const fill=()=>{setContent(c=>({...c,privacyPolicy:fillAnswers(c.privacyPolicy??'',answers),termsText:fillAnswers(c.termsText??'',answers)}));setMsg(`Emma's answers put in where they fit (${answered} of 5). Read them through: they are in her words.`)};

  return <>
    <div className="admin-card admin-fields"><h2 className="wide">Privacy policy and terms</h2>
      <p className="hint wide">The website takes names, emails, phone numbers and deposits, so it needs both. Start from the draft, add Emma&rsquo;s answers, fill anything left in [square brackets] or {'{{braces}}'}, then tick Publish and press <b>Save &amp; publish</b>. When live, they are linked in the footer, at sign-up and on the booking page, and new accounts must tick to agree.</p>
      <p className="hint wide"><b>Emma&rsquo;s answers:</b> {answered} of 5 in her To do list.{answered<5?' The rest stay as gaps until she answers.':''}</p>
      <div className="alert-actions wide">
        {(!privacy.trim()||!terms.trim())&&<button type="button" className="img-btn" onClick={start}>Start from the draft</button>}
        {(privacy.trim()||terms.trim())&&answered>0&&/\{\{\w+\}\}/.test(privacy+terms)&&<button type="button" className="img-btn" onClick={fill}>Put in Emma&rsquo;s answers</button>}
        {live&&<><a className="img-btn ghost" href="/privacy" target="_blank">View privacy policy ↗</a><a className="img-btn ghost" href="/terms" target="_blank">View terms ↗</a></>}
        <span className="cust-msg">{msg}</span>
      </div>
      <label className="wide toggle"><input type="checkbox" checked={live} disabled={!live&&!ready} onChange={e=>setContent(c=>({...c,legalPublished:e.target.checked}))}/> Publish the privacy policy and terms</label>
      <p className={ready?'hint wide':'hint wide alert-off'}>{live?'Live. Untick and Save & publish to take them down.':ready?'Ready to publish.':`Not ready to publish: ${pGaps.length+tGaps.length||'both pages need'} gap${pGaps.length+tGaps.length===1?'':'s'} ${pGaps.length+tGaps.length?'still to fill':'writing'}.`}</p>
    </div>
    {[['privacyPolicy','Privacy policy',privacy,pGaps],['termsText','Terms and conditions',terms,tGaps]].map(([key,title,text,gaps])=><div className="admin-card legal-edit" key={key as string}>
      <h2>{title as string}</h2>
      {(gaps as string[]).length>0&&<details className="legal-gaps" open><summary>{(gaps as string[]).length} still to fill in</summary><ul>{(gaps as string[]).map(g=><li key={g}>{g}</li>)}</ul></details>}
      <textarea aria-label={title as string} value={text as string} rows={24} placeholder="Press Start from the draft above" onChange={e=>{const v=e.target.value;setContent(c=>({...c,[key as string]:v}))}}/>
      <p className="hint">Headings start with ## on their own line; bullet points start with - ; **two stars** make bold. Leave a blank line between paragraphs.</p>
    </div>)}
  </>;
}
