import type {Metadata} from 'next';
import {readSiteContent} from '@/lib/db';
import {publicContent} from '@/lib/site-content';
import {servicesSeo,toMetadata} from '@/lib/page-seo';
import TreatmentsView from '../treatments/treatments-view';

// Built on the server from Emma's live menu, so Google receives every word and
// price of the first category in the page itself, and a link to every other
// category's and treatment's own page.
export const dynamic='force-dynamic';

export async function generateMetadata():Promise<Metadata>{
  const c=publicContent(await readSiteContent());
  return toMetadata(c,servicesSeo(c),'/services',{image:c.servicesHeroImage});
}

export default async function Services(){
  const c=publicContent(await readSiteContent());
  return <TreatmentsView content={c} title={c.servicesTitle||'Treatments'} label={c.homeMenuEyebrow||'Treatment menu'}/>;
}
