// Privacy policy and terms: a starting draft built from what the website really
// does, with gaps for the facts only the business owner can give. Nothing in
// [square brackets] or {{double braces}} may be published (see legalGaps).
//
// The text uses a tiny, safe format: "## Heading", "- bullet", blank lines between
// paragraphs, **bold**. It is rendered as plain React, never as raw HTML.
import type {SiteContent} from './site-content';

export const ANSWER_TOKENS=['legalEntity','contactAddress','retention','cancellation','processors'] as const;
export type AnswerToken=typeof ANSWER_TOKENS[number];

export function draftPrivacy(c:SiteContent):string{
  const biz=c.businessName||'the business';
  return `Last updated: [date this policy is published]

This policy explains what personal information ${biz} collects through this website, why, who it is shared with, how long it is kept and what your rights are.

## Who we are
${biz} is {{legalEntity}}. We are the "controller" of your personal information.

Contact for anything about your information: {{contactAddress}}${c.email?`, or email ${c.email}`:''}${c.phone?`, or call ${c.phone}`:''}.

## What we collect
- **When you book or send a request:** your name, mobile number, email address, the treatment, salon and times you choose, and anything you tell us in the notes box.
- **If you create an account:** your name, email address and a password. We only store a scrambled (hashed) version of your password, never the password itself.
- **Your visits and rewards:** treatments, amounts spent and loyalty points, so we can run the Soul Points scheme and show you your history.
- **Deposits:** whether your deposit has been paid and the amount. Card details are entered on SumUp's secure page and never reach this website.
- **Gift vouchers and courses:** the buyer's name and email, the recipient's name, any message, and what has been used.
- **Our client records:** we may hold your details in our own client list, including records we kept before this website.

If you tell us about a health condition, allergy or medication so that we can treat you safely, we use it only to decide whether and how to treat you. [Emma to confirm: how health information is recorded, for example a consultation form, and that it is used only with your consent.]

## Why we use it, and our lawful basis
- To take and manage your bookings, deposits, vouchers and courses, and to send confirmations and reminders: this is needed to provide what you ask for (contract).
- To run your account and loyalty points: contract.
- To keep business, tax and insurance records: legal obligation and our legitimate interests.
- Health information you give us: your explicit consent, which you can withdraw at any time.

We do not send marketing emails from this website, and we do not sell your information.

## Who we share it with
We use these services to run the website and the business. They only use your information to provide their service to us:
{{processors}}

## Where it is stored
This website and its database are hosted by Railway, whose servers may be outside the UK, including in the United States. [JP to confirm: Railway's data processing terms cover transfers from the UK, then replace this note with: Where information is held outside the UK, it is protected by the safeguards UK data protection law requires.]

## How long we keep it
{{retention}}

If you delete your account, your account, login and points are removed straight away. We keep the record that an appointment happened, without your name or contact details, for our business records.

## Cookies
This website only uses cookies that are needed for it to work: one keeps you signed in to your account, and one keeps the salon owner signed in to the admin area. There are no advertising or tracking cookies, so we do not ask for cookie consent.

## Your rights
You can ask to see the information we hold about you, have it corrected, have it deleted, restrict or object to how we use it, or receive a copy to take elsewhere. You can delete your account yourself at any time from your account page, under "Delete my account".

To make a request, contact us using the details above. We will reply within one month.

If you are unhappy with how we have handled your information, you can complain to the Information Commissioner's Office (ICO): ico.org.uk or 0303 123 1113.`;
}

export function draftTerms(c:SiteContent):string{
  const biz=c.businessName||'the business';
  const deposit=c.depositAmount?.trim();
  const expiry=c.voucherExpiryMonths||12;
  return `Last updated: [date these terms are published]

These terms apply when you book a treatment, pay a deposit, buy a gift voucher or course, or create an account with ${biz} ({{legalEntity}}).

## Booking
- You can book online by choosing a free time, or send a request and we will reply with a time.
- A booking made online is confirmed when you receive a confirmation by email. A request is not a booking until we confirm it.
- Please tell us about any health conditions, allergies or medication before your appointment. We may need to change or decline a treatment if it is not safe for you. [Emma to confirm: patch test policy, for example which treatments need a patch test and how far in advance.]

## Deposits
${deposit?`- A deposit of ${deposit} may be needed to secure your appointment. It comes off the price of your treatment on the day.`:'- A deposit may be needed to secure your appointment. It comes off the price of your treatment on the day.'}
- Deposits are paid by card on SumUp's secure page.
- When you book online with a deposit, we hold the time for 15 minutes while you pay. If payment does not go through in that time, the time is released and nothing is taken.

## Cancelling or changing your appointment
{{cancellation}}

## Prices and payment
Prices are shown on the treatments page and may change from time to time. The price you pay is the one shown when you book. The rest of the price is paid at your appointment.

## Gift vouchers
- Gift vouchers are valid for ${expiry} months from the date they are issued, unless the voucher says otherwise.
- A voucher can be used in part. Anything left stays on the voucher until it expires.
- Vouchers cannot be exchanged for cash. [Emma to confirm: whether vouchers can be refunded, for example within 14 days of purchase if unused.]

## Courses
A course of treatments is for the person named on it and is used one session per visit. [Emma to confirm: how long a course stays valid, and what happens to unused sessions.]

## Loyalty points (Soul Points)
Points are added for treatments, as shown in your account. Points have no cash value and cannot be transferred. We may change the scheme with notice; points you have already earned will still count. [Emma to confirm: what happens to points if the scheme ends.]

## Your account
Keep your password private. You can delete your account at any time from your account page. We may close an account that is misused.

## Your statutory rights
Nothing in these terms affects your legal rights as a consumer.

## Contact
{{contactAddress}}${c.phone?` · ${c.phone}`:''}${c.email?` · ${c.email}`:''}

These terms are governed by the law of England and Wales.`;
}

// Put the owner's answers into the text where the {{gaps}} are. Only filled for
// answers that exist; anything unanswered stays as a gap.
export function fillAnswers(text:string,answers:Partial<Record<AnswerToken,string>>):string{
  return text.replace(/\{\{(\w+)\}\}/g,(m,k:string)=>{
    const v=(answers as Record<string,string|undefined>)[k]?.trim();
    if(!v)return m;
    if(k==='processors')return v.split(/\n|;|,(?![^()]*\))/).map(x=>x.trim()).filter(Boolean).map(x=>/^- /.test(x)?x:`- ${x}`).join('\n');
    return v;
  });
}

const TOKEN_LABEL:Record<string,string>={legalEntity:'Who the business is, legally',contactAddress:'Contact address',retention:'How long records are kept',cancellation:'Cancellation and deposit policy',processors:'Who else holds client data'};
// Everything still to be filled in before publishing.
export function legalGaps(text:string):string[]{
  const gaps=[...text.matchAll(/\{\{(\w+)\}\}/g)].map(m=>`${TOKEN_LABEL[m[1]]??m[1]} (from Emma's answers)`);
  gaps.push(...[...text.matchAll(/\[([^\]]{3,200})\]/g)].map(m=>m[1]));
  return [...new Set(gaps)];
}
export const legalLive=(c:SiteContent)=>c.legalPublished===true&&!!c.privacyPolicy?.trim()&&!!c.termsText?.trim();

// --- Rendering ----------------------------------------------------------------
export type LegalBlock={kind:'h'|'p'|'ul';text?:string;items?:string[]};
export function legalBlocks(text:string):LegalBlock[]{
  const out:LegalBlock[]=[];
  for(const chunk of text.replace(/\r\n/g,'\n').split(/\n{2,}/)){
    const lines=chunk.split('\n').map(l=>l.trimEnd()).filter(l=>l.trim());
    let para:string[]=[];let list:string[]=[];
    const flush=()=>{if(para.length){out.push({kind:'p',text:para.join(' ')});para=[]}if(list.length){out.push({kind:'ul',items:list});list=[]}};
    for(const l of lines){
      if(/^#{1,3}\s+/.test(l)){flush();out.push({kind:'h',text:l.replace(/^#{1,3}\s+/,'')});continue}
      if(/^\s*[-*•]\s+/.test(l)){if(para.length){out.push({kind:'p',text:para.join(' ')});para=[]}list.push(l.replace(/^\s*[-*•]\s+/,''));continue}
      if(list.length){out.push({kind:'ul',items:list});list=[]}
      para.push(l.trim());
    }
    flush();
  }
  return out;
}
// "Text with **bold** bits" → [{text,bold}] pieces.
export const inlinePieces=(s:string)=>s.split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map(p=>/^\*\*[^*]+\*\*$/.test(p)?{text:p.slice(2,-2),bold:true}:{text:p,bold:false});
