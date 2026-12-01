import {bookingByDepositToken,readSiteContent} from '@/lib/db';
import {publicContent} from '@/lib/site-content';
import {formatWhen,shortTreatment} from '@/lib/reply';
import PayShell from './shell';

export const dynamic='force-dynamic';
export const metadata={robots:{index:false,follow:false}};
const pounds=(p:number)=>'£'+(p%100===0?String(p/100):(p/100).toFixed(2));

// A booking's deposit page: what it is for, how much, and one button to pay by
// card on SumUp's secure page. Nothing is charged until the customer presses it.
export default async function PayPage({params,searchParams}:{params:Promise<{token:string}>;searchParams:Promise<{state?:string}>}){
  const {token}=await params;const {state}=await searchParams;
  const [b,raw]=await Promise.all([bookingByDepositToken(token),readSiteContent()]);
  const c=publicContent(raw);
  const phone=c.phone?.trim();
  const call=phone?<p className="booking-contact">Questions? Call or text <a href={`tel:${phone.replace(/\s/g,'')}`}>{phone}</a>.</p>:null;
  if(!b||!b.deposit_pennies)return <PayShell content={c}><p className="eyebrow">Deposit</p><h1>This link is not valid</h1><p>Please check the link in your confirmation, or get in touch.</p>{call}</PayShell>;
  if(b.deposit_status==='paid')return <PayShell content={c}><p className="eyebrow">Deposit</p><h1>Deposit paid. Thank you.</h1><p>We have your {pounds(b.deposit_pennies)} deposit for {shortTreatment(b.treatment)}{b.appointment_at?` on ${formatWhen(b.appointment_at)}`:''}.</p>{call}</PayShell>;
  if(b.status!=='confirmed')return <PayShell content={c}><p className="eyebrow">Deposit</p><h1>This booking is not confirmed</h1><p>There is nothing to pay at the moment.</p>{call}</PayShell>;
  return <PayShell content={c}>
    <p className="eyebrow">Secure your appointment</p>
    <h1>Pay your {pounds(b.deposit_pennies)} deposit</h1>
    <dl className="pay-summary">
      <div><dt>Treatment</dt><dd>{shortTreatment(b.treatment)}</dd></div>
      {b.appointment_at&&<div><dt>When</dt><dd>{formatWhen(b.appointment_at)}</dd></div>}
      {!/^either/i.test(b.location)&&<div><dt>Where</dt><dd>{b.location}</dd></div>}
      <div><dt>Deposit</dt><dd>{pounds(b.deposit_pennies)}, comes off the price on the day</dd></div>
    </dl>
    {state==='error'&&<p className="login-error">Card payment is not available just now. Please try again in a few minutes, or get in touch.</p>}
    {state==='unavailable'&&<p className="login-error">This deposit cannot be paid online at the moment. Please get in touch.</p>}
    <form method="post" action={`/pay/${token}/start`}><button className="primary" type="submit">Pay {pounds(b.deposit_pennies)} by card</button></form>
    <p className="note">You pay on SumUp&rsquo;s secure page. Your card details never come to this website.</p>
    {call}
  </PayShell>;
}
