import {getBookingRequest,markDepositPaid,type BookingRequest} from '../db';
import {getCheckout} from './sumup';
import {sumupAccount} from '../connectors/service';
import {depositPaidEmails} from './notify';

// Ask SumUp about one checkout and, if it is genuinely paid, record the deposit.
// Used by the SumUp notification and by the page the customer returns to, so
// whichever arrives first records it and the other finds it already done.
export async function settleCheckout(checkoutId:string):Promise<{state:'paid'|'pending'|'failed'|'unknown';booking?:BookingRequest}>{
  const c=await getCheckout(checkoutId);
  const m=/^booking-(\d+)-/.exec(String(c.checkout_reference||''));
  if(!m)return {state:'unknown'};
  const booking=await getBookingRequest(Number(m[1]));
  if(!booking||!booking.deposit_pennies)return {state:'unknown'};
  if(booking.deposit_status==='paid')return {state:'paid',booking};
  const acct=await sumupAccount();
  const right=String(c.currency).toUpperCase()==='GBP'&&Math.round(Number(c.amount)*100)===booking.deposit_pennies&&(!acct||c.merchant_code===acct.merchantCode);
  if(c.status==='PAID'&&right){
    const done=await markDepositPaid(booking.id,checkoutId);
    if(done)await depositPaidEmails(done);
    return {state:'paid',booking:done??booking};
  }
  if(c.status==='FAILED'||c.status==='EXPIRED')return {state:'failed',booking};
  return {state:'pending',booking};
}
