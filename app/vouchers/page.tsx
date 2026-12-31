import {readSiteContent} from '@/lib/db';
import {publicContent} from '@/lib/site-content';
import Vouchers from './voucher-form';

// Built on the server with the live content, so the page Google receives (and
// the first view for everyone) has the real menu and prices, not starter wording.
export const dynamic='force-dynamic';

export default async function Page(){
  return <Vouchers initial={publicContent(await readSiteContent())}/>;
}
