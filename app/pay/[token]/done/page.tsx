import Link from 'next/link';
import {bookingByDepositToken,readSiteContent} from '@/lib/db';
import {publicContent} from '@/lib/site-content';
import {settleCheckout} from '@/lib/payments/settle';
import {formatWhen,shortTreatment} from '@/lib/reply';
import PayShell from '../shell';

export const dynamic='force-dynamic';
export const metadata={robots:{index:false,follow:false}};
const pounds=(p:number)=>'£'+(p%100===0?String(p/100):(p/100).toFixed(2));

// Where SumUp sends the customer back. The page asks SumUp itself whether the
// payment went through; the return trip alone proves nothing.
export default async function PayDone({params}:{params:Promise<{token:string}>}){
  const {token}=await params;
  const [b,raw]=await Promise.all([bookingByDepositToken(token),readSiteContent()]);
  const c=publicContent(raw);
  if(!b||!b.deposit_pennies)return <PayShell content={c}><h1>This link is not valid</h1></PayShell>;
  let state:string=b.deposit_status==='paid'?'paid':'pending';
  if(state!=='paid'&&b.deposit_checkout_id){try{state=(await settleCheckout(b.deposit_checkout_id)).state}catch(e){console.error('Could not check SumUp payment',e)}}
  if(state==='paid'&&b.source==='online'){
    const now=await bookingByDepositToken(token);
    if(now?.status==='confirmed')return <PayShell content={c}><p className="eyebrow">All done</p><h1>You&rsquo;re booked in.</h1><p>{shortTreatment(b.treatment)}{b.appointment_at?` on ${formatWhen(b.appointment_at)}`:''}{/^either/i.test(b.location)?'':` at ${b.location}`}. We have your {pounds(b.deposit_pennies)} deposit, and it comes off the price on the day.{b.email?' A confirmation is on its way to your email.':''}</p><Link className="primary" href="/">Back to the website</Link></PayShell>;
    if(now?.status==='new')return <PayShell content={c}><p className="eyebrow">Deposit paid</p><h1>Thank you. Emma will be in touch.</h1><p>We have your {pounds(b.deposit_pennies)} deposit, but that time was taken while the payment went through. Emma will contact you to arrange another time, or refund you.</p><Link className="primary" href="/">Back to the website</Link></PayShell>;
  }
  if(state==='paid')return <PayShell content={c}><p className="eyebrow">All done</p><h1>Deposit paid. Thank you.</h1><p>We have your {pounds(b.deposit_pennies)} deposit for {shortTreatment(b.treatment)}{b.appointment_at?` on ${formatWhen(b.appointment_at)}`:''}.{b.email?' A receipt is on its way to your email.':''}</p><Link className="primary" href="/">Back to the website</Link></PayShell>;
  return <PayShell content={c}><p className="eyebrow">Deposit</p><h1>{state==='failed'?'The payment did not go through':'We are still waiting for SumUp'}</h1>
    <p>{state==='failed'?'Nothing has been taken. You can try again below.':'If you have just paid, this can take a minute. Refresh this page shortly.'}</p>
    <a className="primary" href={`/pay/${token}`}>{state==='failed'?'Try again':'Back to the deposit page'}</a></PayShell>;
}
