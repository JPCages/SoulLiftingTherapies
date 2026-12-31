import { categories, type Category } from './sandbox-data';

export type Feeling = { icon: string; label: string };

export type SiteContent = {
  // Business
  businessName: string; descriptor: string;
  heroTitle: string; heroAccent: string; heroIntro: string;
  phone: string; email: string; horncastle: string; woodhall: string; notice: string;
  categories: Category[];

  // Banner images (behind headings)
  heroImage?: string;        // homepage hero
  accountHeroImage?: string; // customer account hero
  servicesHeroImage?: string; // full-screen photo at the top of the treatments page
  bookingHeroImage?: string;  // full-screen photo at the top of the booking page
  loginHeroImage?: string;    // photo beside the sign-in form

  // Homepage copy
  homeMenuEyebrow?: string; homeMenuHeading?: string;
  homePrivateEyebrow?: string; homePrivateHeading?: string; homePrivateIntro?: string;
  homeLoginCta?: string;

  // Services page copy
  servicesTitle?: string; servicesHelpHeading?: string; servicesHelpCta?: string;

  // Customer account copy
  accountGreeting?: string; accountName?: string; accountSubtitle?: string;
  feelingHeading?: string; feelings?: Feeling[];
  appointmentLabel?: string; appointmentHeading?: string; appointmentEmpty?: string; appointmentHint?: string; appointmentCta?: string;
  wellbeingLabel?: string; wellbeingHint?: string;
  pointsLabel?: string; pointsIntro?: string;
  journeyHeading?: string; journeyIntro?: string;

  // Booking page copy (legacy sandbox fields, no longer rendered)
  bookingEyebrow?: string; bookingHeading?: string; bookingIntro?: string; bookingNote?: string;
  bookingSuccessHeading?: string; bookingSuccessBody?: string;

  // Booking request copy. New keys so saved sandbox wording cannot override them.
  bookingRequestEyebrow?: string; bookingRequestHeading?: string; bookingRequestIntro?: string;
  // Shown instead of the request wording when customers book from the diary.
  bookingDiaryEyebrow?: string; bookingDiaryHeading?: string; bookingDiaryIntro?: string;
  bookingRequestNote?: string; bookingResponseTime?: string;
  bookingRequestSuccessHeading?: string; bookingRequestSuccessBody?: string;
  // Ready-written replies on the desk. {name}, {treatment}, {location} and {business} are filled in.
  replyOffer?: string; replyDecline?: string; replyReview?: string;
  // Google Business Profile: the review link Emma copies from Google, and the
  // description she keeps on her profile (Google allows up to 750 characters).
  googleReviewUrl?: string; googleDescription?: string;
  // How customers book: Emma's own request form, an instant-booking link to the
  // system she already uses (Fresha, Vagaro, Treatwell...), or both.
  // 'diary': customers pick a free time from Emma's own diary on this site and book it there and then.
  bookingMode?: 'request' | 'instant' | 'both' | 'diary'; bookingLink?: string; bookingLinkLabel?: string;
  // Emma's diary (see lib/diary.ts): working hours per weekday and salon (day 0 = Sunday),
  // the gap she wants between clients, start-time spacing, minimum notice and how far ahead.
  diaryHours?: { day: number; location: string; start: string; end: string }[];
  diaryGapMins?: number; diaryStepMins?: number; diaryNoticeHours?: number; diaryAheadDays?: number;
  // Deposit: a payment link from her own card provider, sent with confirmations.
  depositLink?: string; depositAmount?: string;
  // How the deposit is paid: a link Emma pastes in, or card through her connected SumUp
  // (each booking gets its own secure pay page). Unset -> 'link' when a link is set.
  depositMethod?: 'none' | 'link' | 'card';
  // Legal pages (lib/legal.ts). Drafts stay private until legalPublished is set and
  // nothing is left to fill in; then /privacy and /terms go live and are linked.
  privacyPolicy?: string; termsText?: string; legalPublished?: boolean;
  // Branding (lib/brand.ts): the logo (wide), the round icon (header, footer, browser
  // tab, phone home screen) and the picture shown when the site is shared. Uploads.
  brandLogo?: string; brandMark?: string; brandShareImage?: string;
  replyConfirm?: string;
  // Email reminder the day before a confirmed appointment (on unless switched off).
  remindersEnabled?: boolean;
  // Gift vouchers sold with her own payment links; she issues the code once paid.
  vouchersEnabled?: boolean; voucherIntro?: string; voucherTerms?: string; voucherExpiryMonths?: number;
  voucherOptions?: { label: string; amount: number; link: string }[];

  // Customer-app features that are not built yet; off until they are.
  wellbeingEnabled?: boolean; journeyEnabled?: boolean;

  // Homepage layout (2026 redesign). Every field is optional and falls back to a
  // sensible default or hides itself, so existing saved content keeps working.
  homeMenuSub?: string;                 // blank -> a sentence counted from the live menu
  homeHeroCaptionTitle?: string; homeHeroCaptionText?: string;   // blank -> no caption on the photo
  homeTrustYears?: string; homeTrustPlaces?: string;             // blank -> that item is hidden
  homeHowEyebrow?: string; homeHowHeading?: string; homeHowIntro?: string;
  homeStep1Title?: string; homeStep1Text?: string;
  homeStep2Title?: string; homeStep2Text?: string;
  homeStep3Title?: string; homeStep3Text?: string;
  homeFindHeading?: string; homeFindIntro?: string;
  // Reviews on the homepage, copied from Google (or anywhere) by Emma. Empty -> section hidden.
  reviews?: Review[]; reviewsHeading?: string; reviewsUrl?: string;
  // Social links in the footer. Blank -> not shown.
  instagramUrl?: string; facebookUrl?: string; tiktokUrl?: string;
  horncastleHours?: string; woodhallHours?: string;              // blank -> no hours shown

  // Login page copy
  loginEyebrow?: string; loginHeading?: string; loginIntro?: string;
  loginCustomerTitle?: string; loginCustomerBlurb?: string;
  loginAdminTitle?: string; loginAdminBlurb?: string;

  // Loyalty (Soul Points) rules
  loyaltyEnabled?: boolean;
  loyaltyPoundsPerPoint?: number; // £ spent per 1 point (default 10 → £10 = 1 point)
  loyaltyRewardPoints?: number;   // points needed for a reward (default 40 → £400)
  loyaltyRewardText?: string;     // what the reward is

  // Search and sharing. Blank falls back to the coded wording below.
  seoTitle?: string;        // the homepage title in Google results and browser tabs
  seoDescription?: string;  // the line of text under it in Google results
  // The same for the other public pages. Blank falls back to wording built from the content.
  pageSeo?: Partial<Record<SeoPage, { title?: string; description?: string }>>;
  // What each photo shows, for Google and screen readers, keyed by the photo's address
  // (without framing). See lib/images.ts. Blank -> each place describes it from its context.
  imageAlt?: Record<string, string>;
  // Opening hours per salon, day by day (day 0 = Sunday, times "09:30").
  // Used for the hours shown on the site and the business details given to Google.
  // Empty -> the free-text hours above are shown and no hours are given to Google.
  openingHours?: OpeningHours[];
  // A page for each town (/horncastle, /woodhall-spa). Off until Emma publishes them.
  townPagesLive?: boolean; townIntroHorncastle?: string; townIntroWoodhall?: string;

  // Homepage layout as edited in the visual editor. Absent on a document saved
  // before the editor existed: the homepage then derives it from the fields
  // above, so nothing Emma has written is lost.
  puck?: PuckDocument;
};

// Structural shape of a Puck document. Kept local so the content model does not
// drag the editor bundle into every page that imports it.
export type SeoPage = 'services' | 'book' | 'vouchers' | 'horncastle' | 'woodhall';
export type OpeningHours = { day: number; location: string; open: string; close: string };
export type Review = { name: string; text: string; rating?: number; source?: string };

export type PuckDocument = {
  root: { props?: Record<string, unknown> };
  content: { type: string; props: Record<string, unknown> }[];
  zones?: Record<string, { type: string; props: Record<string, unknown> }[]>;
};

export const defaultSiteContent: SiteContent = {
  businessName: 'Soul Lifting Therapies', descriptor: 'Massage & Facial Specialist',
  heroTitle: 'Beauty that feels like', heroAccent: 'time for you.',
  heroIntro: 'Emma creates calm, considered treatments in Horncastle and Woodhall Spa.',
  phone: '07539 867002', email: 'soulliftingtherapies@gmail.com',
  horncastle: 'Coco Hair & Beauty, 25 Bull Ring, Horncastle, LN9 5HU',
  woodhall: 'Ashlex Hair & Beauty, Tattershall Road, Woodhall Spa, Lincolnshire, LN10 6QJ',
  notice: '', categories,

  heroImage: '/images/room-forest.jpeg',
  accountHeroImage: '/images/room-forest.jpeg',
  servicesHeroImage: '/images/room-forest.jpeg',
  bookingHeroImage: '/images/room-shelf.jpeg',
  loginHeroImage: '/images/room-forest.jpeg',

  homeMenuEyebrow: 'Treatment menu',
  homeMenuHeading: 'Choose what feels right today.',
  homePrivateEyebrow: 'Your private space',
  homePrivateHeading: 'Appointments, progress and rewards—together.',
  homePrivateIntro: 'Customer accounts give you a private place for your treatment journey.',
  homeLoginCta: 'Log in or create an account',

  servicesTitle: 'Treatments',
  servicesHelpHeading: 'Not sure which treatment is right for you?',
  servicesHelpCta: 'Ask Emma',

  accountGreeting: 'Welcome back', accountName: 'there', accountSubtitle: 'Your personal wellbeing space',
  feelingHeading: 'How are you feeling today?',
  feelings: [
    { icon: '☾', label: 'Tired' },
    { icon: '☼', label: 'Stressed' },
    { icon: '⌁', label: 'Tight muscles' },
    { icon: '✦', label: 'Dull skin' },
  ],
  appointmentLabel: 'UPCOMING APPOINTMENT', appointmentHeading: 'Next treatment',
  appointmentEmpty: 'No appointment booked', appointmentHint: 'When you book, your appointment will appear here.',
  appointmentCta: 'Book a treatment →',
  wellbeingLabel: 'WELLBEING SCORE', wellbeingHint: 'Your private check-in',
  pointsLabel: 'SOUL POINTS', pointsIntro: 'Rewards will be added once the programme is live.',
  journeyHeading: 'Your treatment journey',
  journeyIntro: 'Keep private before-and-after photos and notes you choose to save, so you can look back at your progress.',

  bookingEyebrow: 'Sandbox booking preview', bookingHeading: 'Choose your time out.',
  bookingIntro: 'These are example slots only. The real app will check Fresha before confirming anything.',
  bookingNote: 'When live, Emma checks the request against Fresha first, then sends the £10 deposit link.',
  bookingSuccessHeading: 'Test request received.',
  bookingSuccessBody: 'No booking has been made, no email was sent and no deposit was requested.',

  bookingRequestEyebrow: 'Request a treatment',
  bookingRequestHeading: 'Tell Emma when suits you.',
  bookingDiaryEyebrow: 'Book a treatment',
  bookingDiaryHeading: 'Choose your time.',
  bookingDiaryIntro: 'Pick your treatment, then a free time at either salon. You are booked straight away and get a confirmation by email.',
  bookingRequestIntro: 'Choose your treatment and the times that work for you. Emma checks her diary and comes back to confirm — sending this does not book the appointment itself.',
  bookingRequestNote: 'Emma confirms by text or email, usually within a day. A £10 deposit secures the appointment once she has confirmed the time.',
  bookingResponseTime: 'within a day',
  bookingRequestSuccessHeading: 'Request sent.',
  bookingMode: 'request', bookingLinkLabel: 'Book online now',
  replyConfirm: "Hi {name}, you're booked in for {treatment} on {when} at {location}. {deposit}See you then! Emma, {business}",
  remindersEnabled: true,
  vouchersEnabled: false,
  voucherIntro: 'Give someone time to themselves. Vouchers can be used for any treatment.',
  voucherTerms: 'Valid for 12 months from purchase. Can be used towards any treatment. Not exchangeable for cash.',
  voucherExpiryMonths: 12,
  voucherOptions: [],
  replyReview: 'Hi {name}, thank you for coming in for {treatment}. If you have a minute, a short Google review would mean a lot to me: {review} Emma, {business}',
  replyOffer: 'Hi {name}, thank you for your request for {treatment}. I can do [day and time] at {location}. Would that suit you? Emma, {business}',
  replyDecline: "Hi {name}, thank you for your request for {treatment}. I'm sorry, I can't fit that in at the times you asked for. Could another day or time work for you? Emma, {business}",
  bookingRequestSuccessBody: 'Emma will check her diary and come back to you to confirm. Nothing is held until she does.',

  wellbeingEnabled: false,
  journeyEnabled: false,

  homeTrustYears: '10+ years in practice',
  homeTrustPlaces: 'Two locations across Lincolnshire',
  homeHowEyebrow: 'Booking',
  homeHowHeading: 'How booking works',
  homeHowIntro: 'Emma keeps her diary in Fresha, so nothing is confirmed by a machine. You ask, she checks, she comes back to you.',
  homeStep1Title: 'Tell her when suits',
  homeStep1Text: 'Pick a treatment and the days or times that work for you. It takes about a minute.',
  homeStep2Title: 'Emma checks her diary',
  homeStep2Text: 'She confirms by text or email, usually within a day. Nothing is held until she does.',
  homeStep3Title: '£10 secures it',
  homeStep3Text: 'A deposit confirms the appointment and comes off the price on the day.',
  homeFindHeading: 'Where to find Emma',
  homeFindIntro: 'Two rooms, both easy to park at.',
  reviews: [], reviewsHeading: 'What clients say',

  loginEyebrow: 'Your private space', loginHeading: 'Welcome back.',
  loginIntro: 'Choose how you would like to continue.',
  loginCustomerTitle: 'I’m a customer', loginCustomerBlurb: 'Appointments, progress and rewards',
  loginAdminTitle: 'I’m Emma', loginAdminBlurb: 'Manage treatments and business content',

  loyaltyEnabled: true,
  loyaltyPoundsPerPoint: 10,
  loyaltyRewardPoints: 40,
  loyaltyRewardText: 'Free 15-minute massage',
};

// Merge a stored (possibly partial) document over the defaults so every field is present.
// What the public sees: the same content without any treatment Emma has hidden.
// The portal asks for everything; every public page gets this.
export function publicContent(c: SiteContent): SiteContent {
  const out = { ...c, categories: c.categories.map(cat => ({ ...cat, services: cat.services.filter(s => !s.hidden) })) };
  // Unpublished legal drafts are not public.
  if (out.legalPublished !== true) { delete out.privacyPolicy; delete out.termsText; }
  return out;
}

export function withDefaults(stored?: Partial<SiteContent> | null): SiteContent {
  const c = { ...defaultSiteContent, ...(stored ?? {}) };
  if (!Array.isArray(c.categories) || c.categories.length === 0) c.categories = categories;
  if (!Array.isArray(c.feelings) || c.feelings.length === 0) c.feelings = defaultSiteContent.feelings;
  return c;
}
