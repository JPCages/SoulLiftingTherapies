import {readSiteContent,type BookingRequest} from '../db';
import {sendEmail,esc} from '../email';
import {alertAddress,sendAppointmentConfirmation} from '../booking-alerts';
import {formatWhen,shortTreatment} from '../reply';

const pounds=(p:number)=>'£'+(p%100===0?String(p/100):(p/100).toFixed(2));

// Once SumUp has confirmed a deposit: tell Emma, and send the customer a receipt.
export async function depositPaidEmails(b:BookingRequest){
  const c=await readSiteContent();
  const amount=pounds(b.deposit_pennies??0), when=b.appointment_at?formatWhen(b.appointment_at):'';
  const to=await alertAddress();
  if(to){
    const text=`${b.name} has paid the ${amount} deposit for ${shortTreatment(b.treatment)}${when?` on ${when}`:''}. It was paid by card through SumUp and will show in your SumUp account.`;
    await sendEmail({to,subject:`Deposit paid: ${amount} from ${b.name}`,text,html:`<div style="font-family:Arial,sans-serif;font-size:15px;color:#173235"><p><b>${esc(b.name)}</b> has paid the <b>${esc(amount)}</b> deposit for ${esc(shortTreatment(b.treatment))}${when?` on ${esc(when)}`:''}.</p><p style="color:#5d6d69">Paid by card through SumUp. It will show in your SumUp account.</p></div>`,replyTo:b.email}).catch(e=>console.error('Deposit alert failed',e));
  }
  if(b.email){
    const text=[`Hi ${b.name},`,'',`Thank you, we have your ${amount} deposit.`,'',`Treatment: ${shortTreatment(b.treatment)}`,when?`When: ${when}`:'','','The deposit comes off the price on the day.',c.businessName].filter(l=>l!=='').join('\n');
    await sendEmail({to:b.email,subject:`${c.businessName}: deposit received`,text,html:`<div style="font-family:Arial,sans-serif;font-size:15px;color:#173235;max-width:560px"><p>Hi ${esc(b.name)},</p><p style="font-size:18px"><b>Thank you, we have your ${esc(amount)} deposit.</b></p><p>Treatment: ${esc(shortTreatment(b.treatment))}${when?`<br>When: ${esc(when)}`:''}</p><p style="color:#5d6d69">The deposit comes off the price on the day.</p><p>${esc(c.businessName)}</p></div>`,replyTo:c.email?.trim()||null}).catch(e=>console.error('Deposit receipt failed',e));
  }
}

// A customer booked a time themselves (and paid the deposit, if one is taken):
// a confirmation for them, and a heads-up for Emma. If the time was taken while
// they paid (`clash`), Emma is asked to sort it and the customer just gets a receipt.
export async function onlineBookingEmails(b:BookingRequest,clash=false){
  const amount=b.deposit_pennies?pounds(b.deposit_pennies):'';
  const when=b.appointment_at?formatWhen(b.appointment_at):'';
  const to=await alertAddress();
  if(clash){await depositPaidEmails(b);if(to)await sendEmail({to,subject:`Please rearrange: ${b.name} paid but the time was taken`,text:`${b.name} booked ${shortTreatment(b.treatment)} online${when?` for ${when}`:''} and paid the ${amount} deposit, but the time was taken while they were paying. It is in Booking requests under Needs a reply. Please offer them another time or refund the deposit in SumUp.\n\nPhone: ${b.phone}`,html:`<div style="font-family:Arial,sans-serif;font-size:15px;color:#173235"><p><b>${esc(b.name)}</b> booked ${esc(shortTreatment(b.treatment))} online${when?` for ${esc(when)}`:''} and paid the ${esc(amount)} deposit, but the time was taken while they were paying.</p><p>It is in <b>Booking requests</b> under Needs a reply. Please offer another time or refund the deposit in SumUp.</p><p>Phone: <a href="tel:${esc(b.phone.replace(/\s/g,''))}">${esc(b.phone)}</a></p></div>`,replyTo:b.email}).catch(e=>console.error('Clash alert failed',e));return}
  if(to){
    const lines=[['Treatment',shortTreatment(b.treatment)],['When',when],['Where',b.location],['Name',b.name],['Phone',b.phone],['Email',b.email??''],['Deposit',amount?`${amount} paid by card`:''],['Notes',b.notes??'']].filter(([,v])=>v) as [string,string][];
    await sendEmail({to,subject:`New booking: ${shortTreatment(b.treatment)}, ${when} (${b.name})`,
      text:[`${b.name} booked online.`,'',...lines.map(([k,v])=>`${k}: ${v}`),'','It is in your diary on the website.'].join('\n'),
      html:`<div style="font-family:Arial,sans-serif;font-size:15px;color:#173235;max-width:560px"><p style="font-size:18px"><b>${esc(b.name)} booked online.</b></p><table style="border-collapse:collapse">${lines.map(([k,v])=>`<tr><td style="padding:5px 12px 5px 0;color:#5d6d69">${esc(k)}</td><td style="padding:5px 0">${esc(v)}</td></tr>`).join('')}</table><p style="color:#5d6d69">It is in your diary on the website.</p></div>`,replyTo:b.email}).catch(e=>console.error('New booking alert failed',e));
  }
  if(b.email){
    const r=await sendAppointmentConfirmation(b).catch(e=>({ok:false as const,reason:'failed' as const,detail:String(e)}));
    if(r&&!r.ok)console.error('Online booking confirmation failed',r.detail);
  }
}
