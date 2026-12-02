import {bookingByDepositToken,setDepositCheckout} from '@/lib/db';
import {createDepositCheckout} from '@/lib/payments/sumup';
import {publicOrigin} from '@/lib/connectors/redirect';
import {shortTreatment} from '@/lib/reply';
import {holdIsLive} from '@/lib/diary';

// The customer pressed "Pay deposit": start a SumUp payment and send them to
// SumUp's secure page. Only a button press (POST) does this, so link previews
// in WhatsApp or email never create payments.
export async function POST(request:Request,{params}:{params:Promise<{token:string}>}){
  const {token}=await params;
  const origin=publicOrigin(request);
  const back=(state:string)=>Response.redirect(`${origin}/pay/${token}?state=${state}`,303);
  const b=await bookingByDepositToken(token);
  if(!b||b.deposit_status!=='due'||!b.deposit_pennies)return back('unavailable');
  // A time booked online is only held for a few minutes while they pay.
  if(b.status==='held'&&!holdIsLive(b.hold_until))return back('expired');
  if(b.status!=='confirmed'&&b.status!=='held')return back('unavailable');
  try{
    const {id,payUrl}=await createDepositCheckout({bookingId:b.id,amountPennies:b.deposit_pennies,
      description:`Deposit: ${shortTreatment(b.treatment)}`,webhookUrl:`${origin}/api/payments/sumup`,returnUrl:`${origin}/pay/${token}/done`});
    await setDepositCheckout(b.id,id);
    return Response.redirect(payUrl,303);
  }catch(e){console.error('Could not start SumUp payment',e);return back('error')}
}
