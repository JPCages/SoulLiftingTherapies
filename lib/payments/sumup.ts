import {sumupAccount} from '../connectors/service';
import {url} from '../connectors/types';

// Card deposits through the salon's own SumUp account, using SumUp's hosted
// payment page. The customer types their card into SumUp, never into this site.
// A payment only counts once this site has asked SumUp directly and SumUp says
// the checkout is PAID for the right amount on the right account.
const api=()=>url('sumup','API',process.env.SUMUP_API_BASE?.trim()||'https://api.sumup.com');

export type Checkout={id:string;status:'PENDING'|'PAID'|'FAILED'|'EXPIRED'|string;amount:number;currency:string;merchant_code:string;checkout_reference:string;hosted_checkout_url?:string};

export class PaymentsError extends Error{constructor(message:string,public setup=false){super(message)}}

async function sumup(path:string,init:RequestInit={}){
  const acct=await sumupAccount();
  if(!acct)throw new PaymentsError('SumUp is not connected yet.',true);
  const r=await fetch(api()+path,{...init,cache:'no-store',headers:{Accept:'application/json','Content-Type':'application/json',Authorization:`Bearer ${acct.key}`,...(init.headers||{})}});
  const body=await r.json().catch(()=>({})) as Record<string,unknown>;
  if(r.status===401||r.status===403)throw new PaymentsError('SumUp refused: the key may not be allowed to take online payments. Create a new API key in SumUp and connect it again.',true);
  if(!r.ok)throw new PaymentsError(`SumUp did not accept that (${r.status}${body.message?`: ${String(body.message)}`:''}).`);
  return {body,acct};
}

// Start a payment for one booking's deposit. Each attempt gets its own reference.
export async function createDepositCheckout(o:{bookingId:number;amountPennies:number;description:string;webhookUrl:string;returnUrl:string}):Promise<{id:string;payUrl:string}>{
  const acct=await sumupAccount();
  if(!acct)throw new PaymentsError('SumUp is not connected yet.',true);
  const ref=`booking-${o.bookingId}-${Date.now().toString(36)}`;
  const {body}=await sumup('/v0.1/checkouts',{method:'POST',body:JSON.stringify({
    checkout_reference:ref.slice(0,64),amount:o.amountPennies/100,currency:'GBP',merchant_code:acct.merchantCode,
    description:o.description.slice(0,120),return_url:o.webhookUrl,redirect_url:o.returnUrl,hosted_checkout:{enabled:true},
  })});
  const id=String(body.id||''),payUrl=String(body.hosted_checkout_url||'');
  if(!id||!payUrl)throw new PaymentsError('SumUp did not return a payment page. Online payments may not be switched on for this SumUp account.',true);
  return {id,payUrl};
}

export async function getCheckout(id:string):Promise<Checkout>{
  const {body}=await sumup(`/v0.1/checkouts/${encodeURIComponent(id)}`);
  return body as unknown as Checkout;
}

// True only when SumUp itself says this checkout is paid, in pounds, for the
// expected amount, on this salon's account.
export async function confirmPaid(id:string,amountPennies:number):Promise<boolean>{
  const acct=await sumupAccount();
  const c=await getCheckout(id);
  return c.status==='PAID'&&String(c.currency).toUpperCase()==='GBP'&&Math.round(Number(c.amount)*100)===amountPennies&&(!acct||c.merchant_code===acct.merchantCode);
}

// The desk's "Check card payments" button: can this key read checkouts?
export async function paymentsReady():Promise<{ok:boolean;message:string}>{
  try{
    await sumup('/v0.1/checkouts?checkout_reference=website-check');
    return {ok:true,message:'SumUp is ready to take card deposits.'};
  }catch(e){return {ok:false,message:e instanceof Error?e.message:'Could not reach SumUp.'}}
}
