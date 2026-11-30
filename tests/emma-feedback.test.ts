import {describe,it,expect} from 'vitest';
import {applyEmmaFeedback,FIND_INTRO,REVIEWS,FRAMES} from '../lib/emma-feedback';
import {siteContentToPuck} from '../lib/puck/migrate';
import {withDefaults} from '../lib/site-content';
import {isFramed,frameScale} from '../app/framed-photo';

const base=()=>({homeFindIntro:'Two rooms, both easy to park at.',categories:[{name:'Eyes & lashes',banner:'/b.jpg'},{name:'Cryotherapy',cardImage:'/c.jpg'},{name:'Massage'}]});

describe("Emma's feedback, applied once",()=>{
  it('changes the parking line, adds reviews, socials and photo framing',()=>{
    const n=applyEmmaFeedback(base())!;
    expect(n.homeFindIntro).toBe(FIND_INTRO);
    expect(n.reviews).toEqual(REVIEWS);
    expect(n.instagramUrl).toMatch(/^https:\/\/www\.instagram\.com\//);
    expect(n.facebookUrl).toMatch(/^https:\/\/www\.facebook\.com\//);
    const cats=n.categories as Record<string,unknown>[];
    expect(cats[0]).toMatchObject(FRAMES['Eyes & lashes']);
    expect(cats[1]).toMatchObject(FRAMES['Cryotherapy']);
    expect(cats[2]).toEqual({name:'Massage'});
  });
  it('leaves anything Emma has changed herself alone',()=>{
    const mine={homeFindIntro:'Park on the square.',reviews:[{name:'A',text:'B'}],instagramUrl:'https://www.instagram.com/x/',facebookUrl:'https://www.facebook.com/x',reviewsUrl:'https://g.page/x',
      categories:[{name:'Eyes & lashes',bannerZoom:100},{name:'Cryotherapy',cardImageZoom:50}]};
    expect(applyEmmaFeedback(mine)).toBeNull();
  });
  it('adds the reviews block to a homepage layout she has published',()=>{
    const n=applyEmmaFeedback({...base(),puck:{content:[{type:'Hero',props:{}},{type:'HowBooking',props:{}},{type:'FindUs',props:{intro:'Two rooms, both easy to park at.'}}]}})!;
    const types=n.puck!.content!.map(b=>b.type);
    expect(types).toEqual(['Hero','HowBooking','Reviews','FindUs']);
    expect(n.puck!.content![3].props.intro).toBe(FIND_INTRO);
  });
});

describe('reviews section and framing',()=>{
  it('only appears on the derived homepage when there are reviews',()=>{
    expect(siteContentToPuck(withDefaults({} as never)).content.some(b=>b.type==='Reviews')).toBe(false);
    expect(siteContentToPuck(withDefaults({reviews:REVIEWS} as never)).content.some(b=>b.type==='Reviews')).toBe(true);
  });
  it('treats unset or 100 zoom as the normal crop',()=>{
    expect(isFramed(undefined)).toBe(false);expect(isFramed(100)).toBe(false);
    expect(isFramed(0)).toBe(true);expect(frameScale(0)).toBe(1);expect(frameScale(100)).toBe(4);
  });
});

describe('phone banners (second round)',()=>{
  it('frames Lycon and CryoPen for phones only, once',async()=>{
    const {applyPhoneBanners,PHONE_FRAMES}=await import('../lib/emma-feedback');
    const n=applyPhoneBanners({categories:[{name:'Lycon Waxing',banner:'/l.jpg',bannerPos:40},{name:'Cryotherapy',banner:'/c.jpg'},{name:'Massage'}]})!;
    const cats=n.categories as Record<string,unknown>[];
    expect(cats[0]).toMatchObject({...PHONE_FRAMES['Lycon Waxing'],bannerPos:40});
    expect(cats[1]).toMatchObject(PHONE_FRAMES['Cryotherapy']);
    expect(cats[2]).toEqual({name:'Massage'});
    expect(applyPhoneBanners(n)).toBeNull();
  });
});
