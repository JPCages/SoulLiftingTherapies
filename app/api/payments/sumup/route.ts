import {settleCheckout} from '@/lib/payments/settle';

// SumUp tells us a checkout changed. The message itself is never trusted:
// settleCheckout asks SumUp directly before recording anything.
export async function POST(request:Request){
  const body=await request.json().catch(()=>({})) as {event_type?:string;id?:string};
  if(body.event_type!=='CHECKOUT_STATUS_CHANGED'||typeof body.id!=='string'||!/^[A-Za-z0-9-]{6,80}$/.test(body.id))return new Response(null,{status:204});
  try{await settleCheckout(body.id)}
  catch(e){console.error('SumUp notification could not be checked',e);return new Response(null,{status:502})}
  return new Response(null,{status:204});
}
