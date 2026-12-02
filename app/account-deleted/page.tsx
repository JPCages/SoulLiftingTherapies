import Link from 'next/link';
import {readSiteContent} from '@/lib/db';
import {publicContent} from '@/lib/site-content';
import PayShell from '../pay/[token]/shell';

export const dynamic='force-dynamic';
export const metadata={title:'Account deleted',robots:{index:false,follow:false}};

export default async function AccountDeleted(){
  const c=publicContent(await readSiteContent());
  return <PayShell content={c}><p className="eyebrow">Done</p><h1>Your account has been deleted.</h1><p>Your login, details and points have been removed. You are always welcome to book again.</p><Link className="primary" href="/">Back to the website</Link></PayShell>;
}
