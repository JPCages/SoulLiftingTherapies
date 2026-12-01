import {readSiteContent,type BookingRequest} from '../db';
import {sendEmail,esc} from '../email';
import {alertAddress} from '../booking-alerts';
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
