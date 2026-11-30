// Soul Lifting Therapies, one-off (Emma's feedback, 30 Nov 2026), applied to the
// live site once. Like lib/launch-layout.ts it only changes what is still as it
// was: anything Emma has edited since is left alone.
// Remove this file at template extraction — it is client data, not template.

export const EMMA_FEEDBACK_KEY='seed_emma_feedback_2026_11_30';

const OLD_FIND_INTRO='Two rooms, both easy to park at.';
export const FIND_INTRO='No parking on site, but free parking close by.';

// Copied word for word from her Google listing (5.0, 12 reviews, checked 30 Nov 2026).
export const REVIEWS=[
  {name:'Helen J.',text:'Emma has such a calm, friendly yet professional manner, I always leave feeling relaxed and pampered - highly recommend!',rating:5,source:'Google'},
  {name:'Ally H.',text:'Highly recommend Emma! So pleased to have found her… I have had two treatments now and more booked! So nice to have found someone that is not only so fantastic at her job but makes you feel really comfortable. Nouveau eye lashes are a game changer.',rating:5,source:'Google'},
  {name:'Jess R.',text:'Emma is lovely. Great place, absolutely amazing choice of treatments. I get my waxing done here and my lvls! Couldn’t recommend more.',rating:5,source:'Google'},
  {name:'Maria N.',text:'I go to Emma for my waxing Emma is always friendly and The lycon wax along with Emma’s technique makes for a relatively pain free experience.',rating:5,source:'Google'},
];
export const REVIEWS_URL='https://maps.google.com/?cid=7430958560184973566';
export const INSTAGRAM_URL='https://www.instagram.com/soulliftingtherapies_/';
export const FACEBOOK_URL='https://www.facebook.com/share/1btrD7VktJ/';

// Photo framing she asked for: brows in the Eyes & lashes banner, the facial
// banner zoomed out, and the whole CryoPen picture on its homepage card.
export const FRAMES:Record<string,Record<string,number>>={
  'Eyes & lashes':{bannerZoom:12,bannerX:68,bannerPos:42},
  'Facials & advanced skin':{bannerZoom:4,bannerX:72,bannerPos:50},
  'Cryotherapy':{cardImageZoom:0,cardImageX:50,cardImagePos:50},
};

type Stored=Record<string,unknown>&{categories?:Array<Record<string,unknown>>;puck?:{content?:Array<{type:string;props:Record<string,unknown>}>}};
const blank=(v:unknown)=>v===undefined||v===null||(typeof v==='string'&&!v.trim());

export function applyEmmaFeedback(stored:Stored):Stored|null{
  const next:Stored={...stored};let changed=false;
  if(next.homeFindIntro===undefined||next.homeFindIntro===OLD_FIND_INTRO){next.homeFindIntro=FIND_INTRO;changed=true}
  if(next.puck&&Array.isArray(next.puck.content)){
    const content=next.puck.content.map(b=>b.type==='FindUs'&&b.props?.intro===OLD_FIND_INTRO?(changed=true,{...b,props:{...b.props,intro:FIND_INTRO}}):b);
    next.puck={...next.puck,content};
  }
  if(!Array.isArray(next.reviews)||next.reviews.length===0){next.reviews=REVIEWS;changed=true}
  // A homepage layout she has published herself gets the reviews section too,
  // after "How booking works" (or before "Where to find Emma").
  if(next.puck&&Array.isArray(next.puck.content)&&!next.puck.content.some(b=>b.type==='Reviews')){
    const c=[...next.puck.content];
    const how=c.findIndex(b=>b.type==='HowBooking'),find=c.findIndex(b=>b.type==='FindUs');
    const at=how>=0?how+1:find>=0?find:c.length;
    c.splice(at,0,{type:'Reviews',props:{id:'reviews',eyebrow:'Reviews',heading:'What clients say',linkLabel:'All reviews on Google'}});
    next.puck={...next.puck,content:c};changed=true;
  }
  if(blank(next.reviewsUrl)){next.reviewsUrl=REVIEWS_URL;changed=true}
  if(blank(next.instagramUrl)){next.instagramUrl=INSTAGRAM_URL;changed=true}
  if(blank(next.facebookUrl)){next.facebookUrl=FACEBOOK_URL;changed=true}
  if(Array.isArray(next.categories)){
    next.categories=next.categories.map(c=>{
      const f=FRAMES[String(c.name)];if(!f)return c;
      // Only frame a photo that has not been framed already.
      const key=Object.keys(f).find(k=>k.endsWith('Zoom'))!;
      if(c[key]!==undefined)return c;
      changed=true;return {...c,...f};
    });
  }
  return changed?next:null;
}

// Second round (30 Nov 2026, evening): on phones the Lycon and CryoPen advert
// banners cropped badly behind the heading, and the brows banner cut the brow, and the one position slider moved
// both screens. Phones now show the whole advert at the top of the banner, with
// the heading on the soft fill underneath. Computers are unchanged.
export const PHONE_BANNERS_KEY='seed_emma_phone_banners_2026_11_30';
export const PHONE_FRAMES:Record<string,Record<string,number>>={
  'Lycon Waxing':{bannerZoomM:0,bannerXM:50,bannerPosM:0},
  'Cryotherapy':{bannerZoomM:0,bannerXM:50,bannerPosM:0},
  // "Mobile pic needs moving to see the whole of the brow": whole photo on phones.
  'Brows & lashes':{bannerZoomM:0,bannerXM:50,bannerPosM:50},
  'Eyes & lashes':{bannerZoomM:0,bannerXM:50,bannerPosM:50},
};
export function applyPhoneBanners(stored:Stored):Stored|null{
  if(!Array.isArray(stored.categories))return null;
  let changed=false;
  const categories=stored.categories.map(c=>{
    const f=PHONE_FRAMES[String(c.name)];
    if(!f||c.bannerZoomM!==undefined||c.bannerPosM!==undefined||c.bannerXM!==undefined)return c;
    changed=true;return {...c,...f};
  });
  return changed?{...stored,categories}:null;
}
