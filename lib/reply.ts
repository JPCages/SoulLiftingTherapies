// Ready-written replies to a booking request, and the links that open them in
// WhatsApp, Messages or email on Emma's phone or computer.

export type ReplyKind='offer'|'decline'|'confirm';
type Req={name:string;treatment:string;location:string;phone:string;email:string|null};

// "Facial (£45, 45 minutes)" reads better in a message as "Facial".
export const shortTreatment=(t:string)=>t.replace(/\s*\([^)]*\)\s*$/,'').trim()||t;
const firstName=(n:string)=>n.trim().split(/\s+/)[0]||n.trim();

export function fillReply(template:string,r:Req,business:string,review='',extra:{when?:string;deposit?:string}={}):string{
  const where=/^either/i.test(r.location)?'[Horncastle or Woodhall Spa]':r.location;
  return template
    .replace(/\{name\}/g,firstName(r.name))
    .replace(/\{treatment\}/g,shortTreatment(r.treatment))
    .replace(/\{location\}/g,where)
    .replace(/\{business\}/g,business)
    .replace(/\{review\}/g,review)
    .replace(/\{when\}/g,extra.when||'[day and time]')
    .replace(/\{deposit\}/g,extra.deposit?extra.deposit.trim()+' ':'');
}

// Appointment times always read in UK time, whatever the server's clock says.
export function formatWhen(iso:string):string{
  const d=new Date(iso);
  if(Number.isNaN(d.getTime()))return '';
  const day=d.toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',timeZone:'Europe/London'});
  const time=d.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/London'});
  return `${day} at ${time}`;
}

// The deposit sentence, only when the salon has given a payment link.
// How this salon takes deposits, from its settings.
export function depositMode(c:{depositMethod?:string;depositLink?:string}):'none'|'link'|'card'{
  if(c.depositMethod==='card'||c.depositMethod==='none'||c.depositMethod==='link')return c.depositMethod==='link'&&!c.depositLink?.trim()?'none':c.depositMethod;
  return c.depositLink?.trim()?'link':'none';
}
export function depositPennies(c:{depositAmount?:string}):number|null{
  const m=(c.depositAmount||'').replace(/,/g,'').match(/(\d+(?:\.\d{1,2})?)/);
  const p=m?Math.round(parseFloat(m[1])*100):0;
  return p>0&&p<=100000?p:null;
}
// The deposit sentence. `payUrl` is the booking's own card payment page, when the
// salon takes deposits by card; otherwise the payment link from the settings.
export function depositLine(c:{depositLink?:string;depositAmount?:string;depositMethod?:string},payUrl?:string):string{
  const mode=depositMode(c);
  if(mode==='none'||(mode==='card'&&!payUrl))return '';
  const link=mode==='card'?payUrl:c.depositLink?.trim();
  if(!link)return '';
  const amount=c.depositAmount?.trim();
  return `To hold your slot, please pay the ${amount?amount+' ':''}deposit here: ${link}`;
}

// UK mobile numbers as WhatsApp wants them: digits only, 44 instead of the leading 0.
export function waNumber(phone:string):string|null{
  let d=phone.replace(/\D/g,'');
  if(d.startsWith('00'))d=d.slice(2);
  if(d.startsWith('0'))d='44'+d.slice(1);
  return d.length>=10?d:null;
}

export function replyLinks(r:Req,message:string,subject:string){
  const wa=waNumber(r.phone);
  const body=encodeURIComponent(message);
  return {
    whatsapp:wa?`https://wa.me/${wa}?text=${body}`:null,
    // "?&body=" is read by both iPhone and Android messaging apps.
    sms:`sms:${r.phone.replace(/[^\d+]/g,'')}?&body=${body}`,
    email:r.email?`mailto:${r.email}?subject=${encodeURIComponent(subject)}&body=${body}`:null,
  };
}
