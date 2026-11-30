// Shared by the /advertise page and the /api/advertise-inquiry endpoint.

/**
 * Introductory $10 offer for the first 10 customers. To switch it off once the
 * slots are filled, set the GitHub repository variable
 * PUBLIC_ADVERTISE_INTRO_OFFER=false (read at build time) and redeploy, or
 * change the fallback below to `false`.
 */
export const INTRO_OFFER_ENABLED = (import.meta.env.PUBLIC_ADVERTISE_INTRO_OFFER ?? '').trim().toLowerCase() !== 'false';

export const CONTACT_EMAIL = 'animesparks7@gmail.com';

export interface AdvertiseService {
  value: string;
  label: string;
  /** USD amount reported with the lead conversion, when the price is fixed. */
  price?: number;
  intro?: boolean;
}

const ALL_SERVICES: AdvertiseService[] = [
  { value: 'intro-guest-post', label: '$10 introductory guest post', price: 10, intro: true },
  { value: 'standard-guest-post', label: '$20 standard guest post', price: 20 },
  { value: 'sponsored-article', label: '$30 sponsored article', price: 30 },
  { value: 'bulk-guest-posting', label: 'Bulk guest posting' },
  { value: 'brand-collaboration', label: 'Brand collaboration' },
  { value: 'banner-advertising', label: 'Banner advertising' },
  { value: 'other', label: 'Other' },
];

export const ADVERTISE_SERVICES = ALL_SERVICES.filter(service => INTRO_OFFER_ENABLED || !service.intro);
export const serviceByValue = (value: string) => ADVERTISE_SERVICES.find(service => service.value === value);

/** Campaign attribution parameters kept with each inquiry. */
export const ATTRIBUTION_KEYS = ['gclid', 'gbraid', 'wbraid', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'] as const;

/**
 * Verified figures from Google Search Console (web search): the 28-day figure is the
 * Performance report read on 30 November 2026 (904K), the rest the export of 24 November 2026. Impressions count appearances in Google results, not visits.
 * Update these values and dates together when refreshing the page.
 */
export const SEARCH_STATS = {
  impressions28d: '900,000+',
  impressions28dRange: '1 – 28 November 2026',
  impressionsYtd: '2.2M+',
  impressionsYtdRange: '1 January – 21 November 2026',
  countries: '111',
  topMarkets: 'United States, India, the Philippines, the United Kingdom and Canada',
  pagesInSearch: '870+',
  source: 'Google Search Console, web search',
};
