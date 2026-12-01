import SiteHeader from '../../site-header';
import SiteFooter from '../../site-footer';
import type {SiteContent} from '@/lib/site-content';

// The plain, calm page around every deposit step.
export default function PayShell({content,children}:{content:SiteContent;children:React.ReactNode}){
  return <><SiteHeader content={content}/><main className="booking-page site-lux pay-page"><section className="pay-card">{children}</section></main><SiteFooter content={content}/></>;
}
