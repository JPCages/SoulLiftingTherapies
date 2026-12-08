// The business's own logo, icon and sharing picture. Each is an upload from the
// Desk (Business details → Your branding); until one is set, the original files
// that shipped with the site are used.
import type {SiteContent} from './site-content';

type Brand=Pick<SiteContent,'brandLogo'|'brandMark'|'brandShareImage'>;
export const BRAND_DEFAULTS={logo:'/brand/logo-horizontal.webp',mark:'/brand/mark-lotus.webp',share:'/brand/logo-emblem.png',icon:'/icon.png'} as const;
// Only the site's own uploads are accepted as brand images.
const own=(u?:string)=>{const v=(u||'').trim();return /^\/api\/image\/[A-Za-z0-9.-]+$/.test(v)?v:''};
export const logoSrc=(c:Brand)=>own(c.brandLogo)||BRAND_DEFAULTS.logo;
export const markSrc=(c:Brand)=>own(c.brandMark)||BRAND_DEFAULTS.mark;
export const shareSrc=(c:Brand)=>own(c.brandShareImage)||BRAND_DEFAULTS.share;
export const isUpload=(src:string)=>src.startsWith('/api/image/');
// Where a browser tab icon / home-screen icon / social preview should come from.
export function brandFile(c:Brand,kind:'icon'|'logo'|'share'):string{
  if(kind==='logo')return logoSrc(c);
  if(kind==='share')return shareSrc(c);
  return own(c.brandMark)||BRAND_DEFAULTS.icon;
}
