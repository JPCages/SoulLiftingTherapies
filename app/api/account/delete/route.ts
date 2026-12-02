import {NextResponse} from 'next/server';
import {CUSTOMER_COOKIE,currentCustomerId,verifyPassword} from '@/lib/customer-auth';
import {getCustomerById,deleteCustomerAccount} from '@/lib/db';
import {LOGIN_THROTTLED,clientIp,loginLimiter} from '@/lib/rate-limit';
import {alertAddress} from '@/lib/booking-alerts';
import {sendEmail,esc} from '@/lib/email';
import {formatWhen} from '@/lib/reply';

// A signed-in customer deletes their own account. They type their password again,
// so a borrowed phone cannot do it. Shares the sign-in throttle.
export async function POST(request:Request){
  if(!process.env.DATABASE_URL)return NextResponse.json({error:'Accounts are not available.'},{status:503});
  const id=await currentCustomerId();
  if(!id)return NextResponse.json({error:'Please sign in again.'},{status:401});
  const ip=clientIp(request);
  if(loginLimiter.isLimited(ip))return NextResponse.json(LOGIN_THROTTLED,{status:429});
  const {password}=await request.json().catch(()=>({})) as {password?:string};
  const c=await getCustomerById(id);
  if(!c)return NextResponse.json({error:'Please sign in again.'},{status:401});
  if(!password||!verifyPassword(password,c.password_hash)){loginLimiter.record(ip);return NextResponse.json({error:'That password is not correct.'},{status:401})}
  const out=await deleteCustomerAccount(id);
  if(!out.ok)return NextResponse.json({error:`You have an appointment on ${formatWhen(out.upcoming)}. Please contact us to cancel it first, then you can delete your account.`},{status:409});
  // Let the salon know, so the same person can be removed from any other records if they ask.
  const to=await alertAddress().catch(()=>null);
  if(to&&out.email)await sendEmail({to,subject:`Account deleted: ${out.name}`,
    text:`${out.name} (${out.email}) deleted their account on the website. Their login and points have been removed, and their past website bookings no longer show their name or contact details.\n\nIf they also asked you to delete everything, remember your other records, such as Fresha.`,
    html:`<div style="font-family:Arial,sans-serif;font-size:15px;color:#173235"><p><b>${esc(out.name)}</b> (${esc(out.email)}) deleted their account on the website.</p><p>Their login and points have been removed, and their past website bookings no longer show their name or contact details.</p><p style="color:#5d6d69">If they also asked you to delete everything, remember your other records, such as Fresha.</p></div>`}).catch(e=>console.error('Account deletion notice failed',e));
  const res=NextResponse.json({ok:true});
  res.cookies.set(CUSTOMER_COOKIE,'',{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/',maxAge:0});
  return res;
}
