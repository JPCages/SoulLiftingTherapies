import {getSetting,setSetting,readSiteContent,type NewBookingRequest} from './db';
import {sendEmail,esc,type EmailResult} from './email';
import {siteUrl} from './seo';
import {formatWhen,depositLine,depositMode,shortTreatment} from './reply';

export const ALERT_EMAIL_KEY='booking_alert_email';
// The last failed alert, so the portal can say alerts have stopped instead of
// failing silently (a Gmail app password is revoked when the password changes).
export const ALERT_ERROR_KEY='booking_alert_last_error';

async function remember(r:EmailResult){
  if(r.ok)await setSetting(ALERT_ERROR_KEY,null).catch(()=>{});
  else if(r.reason==='failed')await setSetting(ALERT_ERROR_KEY,`${new Date().toISOString()}|${r.detail??'Unknown error'}`).catch(()=>{});
  return r;
}

// Where alerts go: the address Emma set in the portal, else her public email.
export async function alertAddress():Promise<string|null>{
  const set=(await getSetting(ALERT_EMAIL_KEY))?.trim();
  if(set)return set;
  const c=await readSiteContent();
  return c.email?.trim()||null;
}

function portalLink(){
  const base=siteUrl();
  return base?new URL('/portal',base).toString():'/portal';
}

// Email Emma about a new request. Reply-to is the customer, when they gave an
// email, so she can answer them straight from her inbox.
export async function notifyNewBooking(r:NewBookingRequest):Promise<EmailResult>{
  const to=await alertAddress();
  if(!to)return {ok:false,reason:'not-configured',detail:'No alert address'};
  const rows:[string,string|null][]=[
    ['Treatment',r.treatment],['Where',r.location],['When suits',r.preferences],
    ['Phone',r.phone],['Email',r.email],['Notes',r.notes],
  ];
  const present=rows.filter(([,v])=>v&&v.trim()) as [string,string][];
  const text=[
    `New booking request from ${r.name}`,
    '',
    ...present.map(([k,v])=>`${k}: ${v}`),
    '',
    'Nothing is booked until you confirm it. Check Fresha, then reply to the customer.',
    `Open your portal: ${portalLink()}`,
  ].join('\n');
  const html=`<div style="font-family:Arial,sans-serif;font-size:15px;color:#173235;max-width:560px">
  <p style="font-size:18px;margin:0 0 14px"><b>New booking request from ${esc(r.name)}</b></p>
  <table style="border-collapse:collapse;width:100%">${present.map(([k,v])=>
    `<tr><td style="padding:6px 12px 6px 0;color:#5d6d69;vertical-align:top;white-space:nowrap">${esc(k)}</td><td style="padding:6px 0">${
      k==='Phone'?`<a href="tel:${esc(v.replace(/\s/g,''))}" style="color:#00544d">${esc(v)}</a>`:
      k==='Email'?`<a href="mailto:${esc(v)}" style="color:#00544d">${esc(v)}</a>`:
      esc(v).replace(/\n/g,'<br>')}</td></tr>`).join('')}</table>
  <p style="margin:18px 0 6px;color:#5d6d69">Nothing is booked until you confirm it. Check Fresha, then reply to the customer.</p>
  <p style="margin:0"><a href="${esc(portalLink())}" style="color:#00544d;font-weight:bold">Open your portal</a></p>
</div>`;
  return remember(await sendEmail({to,subject:`New booking request: ${r.treatment} — ${r.name}`,text,html,replyTo:r.email}));
}

export async function sendTestAlert(to:string):Promise<EmailResult>{
  const text=`This is a test from your website.\n\nWhen a customer sends a booking request, the details will arrive at this address.\n\nOpen your portal: ${portalLink()}`;
  const html=`<div style="font-family:Arial,sans-serif;font-size:15px;color:#173235"><p><b>This is a test from your website.</b></p><p>When a customer sends a booking request, the details will arrive at this address.</p><p><a href="${esc(portalLink())}" style="color:#00544d;font-weight:bold">Open your portal</a></p></div>`;
  return remember(await sendEmail({to,subject:'Test: booking alerts are working',text,html}));
}

// A copy for the customer, when they gave an email address, so they know the
// request arrived. Sent from Emma's own mailbox; replies go to her public
// email. The wording is hers (the "after someone sends a request" text in the
// portal), and it says plainly that nothing is booked yet.
export async function confirmToCustomer(r:NewBookingRequest):Promise<EmailResult|null>{
  if(!r.email)return null;
  const c=await readSiteContent();
  const heading=(c.bookingRequestSuccessHeading||'Request sent.').trim();
  const body=(c.bookingRequestSuccessBody||'').trim();
  const rows:[string,string][]=([['Treatment',r.treatment],['Where',r.location],['When suits',r.preferences]] as [string,string|null][])
    .filter(([,v])=>v&&v.trim()) as [string,string][];
  const phone=c.phone?.trim();
  const text=[
    `Hi ${r.name},`,'',heading,body,'',
    'Your request:',...rows.map(([k,v])=>`${k}: ${v}`),'',
    phone?`Need it sooner? Call or text ${phone}.`:'',
    c.businessName,
  ].filter(l=>l!==undefined).join('\n');
  const html=`<div style="font-family:Arial,sans-serif;font-size:15px;color:#173235;max-width:560px">
  <p style="margin:0 0 12px">Hi ${esc(r.name)},</p>
  <p style="font-size:18px;margin:0 0 8px"><b>${esc(heading)}</b></p>
  ${body?`<p style="margin:0 0 16px">${esc(body)}</p>`:''}
  <table style="border-collapse:collapse;width:100%">${rows.map(([k,v])=>`<tr><td style="padding:6px 12px 6px 0;color:#5d6d69;vertical-align:top;white-space:nowrap">${esc(k)}</td><td style="padding:6px 0">${esc(v).replace(/\n/g,'<br>')}</td></tr>`).join('')}</table>
  ${phone?`<p style="margin:18px 0 6px;color:#5d6d69">Need it sooner? Call or text <a href="tel:${esc(phone.replace(/\s/g,''))}" style="color:#00544d">${esc(phone)}</a>.</p>`:''}
  <p style="margin:0">${esc(c.businessName)}</p>
</div>`;
  return sendEmail({to:r.email,subject:`${c.businessName}: we have your request`,text,html,replyTo:c.email?.trim()||null});
}

// --- Appointments: the confirmation Emma sends when she sets a time, and the
// reminder the site sends the day before. Both come from her own mailbox and
// replies go to her public email.
type Appointment={name:string;email:string|null;treatment:string;location:string;appointment_at:string|null;deposit_token?:string|null;deposit_status?:string|null;deposit_pennies?:number|null};
const payUrlFor=(r:Appointment)=>{const base=siteUrl();return base&&r.deposit_token&&r.deposit_status==='due'?new URL(`/pay/${r.deposit_token}`,base).toString():undefined};

function appointmentEmail(kind:'confirm'|'reminder',r:Appointment,c:Awaited<ReturnType<typeof readSiteContent>>){
  const when=r.appointment_at?formatWhen(r.appointment_at):'';
  const where=/^either/i.test(r.location)?'':r.location;
  const payUrl=payUrlFor(r);
  const deposit=kind==='confirm'||payUrl?depositLine(c,payUrl):'';
  const phone=c.phone?.trim();
  const heading=kind==='confirm'?"You're booked in.":'See you tomorrow.';
  const paid=r.deposit_status==='paid'&&r.deposit_pennies?`£${r.deposit_pennies%100===0?r.deposit_pennies/100:(r.deposit_pennies/100).toFixed(2)} paid, comes off the price on the day`:'';
  const rows:[string,string][]=([['Treatment',shortTreatment(r.treatment)],['When',when],['Where',where],['Deposit',paid]] as [string,string][]).filter(([,v])=>v);
  const change=phone?`Need to change it? Call or text ${phone}.`:'Need to change it? Just reply to this email.';
  const text=[`Hi ${r.name},`,'',heading,'',...rows.map(([k,v])=>`${k}: ${v}`),'',deposit,deposit?'':null,change,'',c.businessName].filter(l=>l!==null).join('\n');
  const depositHtml=deposit?`<p style="margin:16px 0 0;padding:12px 14px;background:#f4efe6;border-radius:8px">To hold your slot, please pay the ${esc(c.depositAmount?.trim()?c.depositAmount.trim()+' ':'')}deposit: <a href="${esc(depositMode(c)==='card'?payUrl!:c.depositLink!.trim())}" style="color:#00544d;font-weight:bold">Pay deposit${depositMode(c)==='card'?' by card':''}</a></p>`:'';
  const html=`<div style="font-family:Arial,sans-serif;font-size:15px;color:#173235;max-width:560px">
  <p style="margin:0 0 12px">Hi ${esc(r.name)},</p>
  <p style="font-size:18px;margin:0 0 12px"><b>${esc(heading)}</b></p>
  <table style="border-collapse:collapse;width:100%">${rows.map(([k,v])=>`<tr><td style="padding:6px 12px 6px 0;color:#5d6d69;white-space:nowrap">${esc(k)}</td><td style="padding:6px 0">${esc(v)}</td></tr>`).join('')}</table>
  ${depositHtml}
  <p style="margin:18px 0 6px;color:#5d6d69">${phone?`Need to change it? Call or text <a href="tel:${esc(phone.replace(/\s/g,''))}" style="color:#00544d">${esc(phone)}</a>.`:'Need to change it? Just reply to this email.'}</p>
  <p style="margin:0">${esc(c.businessName)}</p>
</div>`;
  const subject=kind==='confirm'?`${c.businessName}: booked for ${when}`:`Reminder: ${shortTreatment(r.treatment)} ${when}`;
  return {text,html,subject};
}

export async function sendAppointmentConfirmation(r:Appointment):Promise<EmailResult|null>{
  if(!r.email||!r.appointment_at)return null;
  const c=await readSiteContent();
  const m=appointmentEmail('confirm',r,c);
  return sendEmail({to:r.email,...m,replyTo:c.email?.trim()||null});
}

export async function sendAppointmentReminder(r:Appointment):Promise<EmailResult|null>{
  if(!r.email||!r.appointment_at)return null;
  const c=await readSiteContent();
  const m=appointmentEmail('reminder',r,c);
  return sendEmail({to:r.email,...m,replyTo:c.email?.trim()||null});
}
