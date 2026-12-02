import {getBookingRequest,markDepositPaid,confirmHeldBooking,readSiteContent,type BookingRequest} from '../db';
import {getCheckout} from './sumup';
import {sumupAccount} from '../connectors/service';
import {depositPaidEmails,onlineBookingEmails} from './notify';
import {diarySettings,durationFromTreatment,isFree} from '../diary';
import {freshaBusy} from '../fresha';

// A time booked online is held while the customer pays. Once paid, confirm it
// (or, if it was given away after the hold ran out, hand it back to Emma).
async function confirmIfHeld(b:BookingRequest):Promise<BookingRequest>{
  if(b.status!=='held'||!b.appointment_at)return b;
  const s=diarySettings(await readSiteContent());
  const at=new Date(b.appointment_at).toISOString();
  const fresha=await freshaBusy().catch(()=>({events:[]}));
  const out=await confirmHeldBooking(b.id,busy=>isFree(at,b.location,durationFromTreatment(b.treatment),{...s,noticeHours:0},[...busy,...fresha.events],Date.now()-1));
  if(!out)return b;
  await onlineBookingEmails(out.booking,out.state==='clash');
  return out.booking;
}

// Ask SumUp about one checkout and, if it is genuinely paid, record the deposit.
// Used by the SumUp notification and by the page the customer returns to, so
// whichever arrives first records it and the other finds it already done.
export async function settleCheckout(checkoutId:string):Promise<{state:'paid'|'pending'|'failed'|'unknown';booking?:BookingRequest}>{
  const c=await getCheckout(checkoutId);
  const m=/^booking-(\d+)-/.exec(String(c.checkout_reference||''));
  if(!m)return {state:'unknown'};
  const booking=await getBookingRequest(Number(m[1]));
  if(!booking||!booking.deposit_pennies)return {state:'unknown'};
  if(booking.deposit_status==='paid')return {state:'paid',booking:await confirmIfHeld(booking)};
  const acct=await sumupAccount();
  const right=String(c.currency).toUpperCase()==='GBP'&&Math.round(Number(c.amount)*100)===booking.deposit_pennies&&(!acct||c.merchant_code===acct.merchantCode);
  if(c.status==='PAID'&&right){
    const done=await markDepositPaid(booking.id,checkoutId);
    if(!done)return {state:'paid',booking};
    // Booked online: one "you're booked in" email covers the deposit too.
    if(done.status==='held')return {state:'paid',booking:await confirmIfHeld(done)};
    await depositPaidEmails(done);
    return {state:'paid',booking:done};
  }
  if(c.status==='FAILED'||c.status==='EXPIRED')return {state:'failed',booking};
  return {state:'pending',booking};
}
