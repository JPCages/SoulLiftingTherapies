import type {Metadata} from 'next';
import {readSiteContent} from '@/lib/db';
import {publicContent} from '@/lib/site-content';
import {bookSeo,toMetadata} from '@/lib/page-seo';

// Title and description from the Desk (Business & branding → Search & sharing),
// or wording that matches how customers book.
export const dynamic='force-dynamic';

export async function generateMetadata():Promise<Metadata>{
  const c=publicContent(await readSiteContent());
  return toMetadata(c,bookSeo(c),'/book',{image:c.bookingHeroImage});
}

export default function Layout({children}:{children:React.ReactNode}){return children;}
