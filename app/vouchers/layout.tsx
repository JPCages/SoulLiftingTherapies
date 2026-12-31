import type {Metadata} from 'next';
import {readSiteContent} from '@/lib/db';
import {publicContent} from '@/lib/site-content';
import {toMetadata,vouchersSeo} from '@/lib/page-seo';

// Kept out of Google while vouchers are switched off, so no one lands on a page
// that cannot sell them.
export const dynamic='force-dynamic';

export async function generateMetadata():Promise<Metadata>{
  const c=publicContent(await readSiteContent());
  return toMetadata(c,vouchersSeo(c),'/vouchers',{noindex:c.vouchersEnabled!==true});
}

export default function Layout({children}:{children:React.ReactNode}){return children;}
