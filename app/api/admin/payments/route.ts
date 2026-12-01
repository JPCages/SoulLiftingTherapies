import {isAdmin} from '@/lib/auth';
import {paymentsReady} from '@/lib/payments/sumup';

// The desk's "Check SumUp is ready for card deposits" button.
export async function GET(){
  if(!(await isAdmin()))return Response.json({error:'Admin sign-in required'},{status:401});
  return Response.json(await paymentsReady());
}
