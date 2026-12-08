import {describe,it,expect} from 'vitest';
import {logoSrc,markSrc,shareSrc,brandFile,isUpload,BRAND_DEFAULTS} from '../lib/brand';

describe('branding',()=>{
  it('uses the original files until something is uploaded',()=>{
    expect(logoSrc({})).toBe(BRAND_DEFAULTS.logo);
    expect(markSrc({})).toBe(BRAND_DEFAULTS.mark);
    expect(shareSrc({})).toBe(BRAND_DEFAULTS.share);
    expect(brandFile({},'icon')).toBe(BRAND_DEFAULTS.icon);
  });
  it('uses uploads from the Desk',()=>{
    const c={brandLogo:'/api/image/abc.png',brandMark:'/api/image/def.png',brandShareImage:'/api/image/ghi.jpg'};
    expect(logoSrc(c)).toBe('/api/image/abc.png');
    expect(brandFile(c,'icon')).toBe('/api/image/def.png');
    expect(brandFile(c,'share')).toBe('/api/image/ghi.jpg');
    expect(isUpload(markSrc(c))).toBe(true);
  });
  it('ignores anything that is not one of the site\'s own uploads',()=>{
    for(const bad of ['https://evil.example/logo.png','javascript:alert(1)','/api/image/../../etc','//cdn.example/x.png','/brand/../../secret'])
      expect(logoSrc({brandLogo:bad})).toBe(BRAND_DEFAULTS.logo);
  });
});
