export interface NavItem {
  label: string;
  shortLabel?: string;
  href: string;
}

export interface ServiceCardInfo {
  title: string;
  href: string;
  scopeKey:
    | 'utility_potholing'
    | 'slot_trenching'
    | 'winter_frozen_ground'
    | 'substation_pole_holes';
  description: string;
  tag: string;
  image: string;
  imageAlt: string;
}

const rawPhoneDisplay =
  import.meta.env.PUBLIC_DISPATCH_PHONE_DISPLAY?.trim() || '(315) XXX-XXXX';
const rawPhoneE164 =
  import.meta.env.PUBLIC_DISPATCH_PHONE_E164?.trim() || '+13150000000';
const rawWebhookUrl =
  import.meta.env.PUBLIC_N8N_WEBHOOK_URL?.trim() || '';
const rawAssignedOperator =
  import.meta.env.PUBLIC_ASSIGNED_OPERATOR?.trim() || 'unassigned_trial';

export const SITE = {
  domain: 'syracusehydrovac.com',
  siteUrl: 'https://syracusehydrovac.com',
  brandName: 'Syracuse Hydrovac',
  brandTagline: 'Central NY B2B Hydro Excavation Dispatch',
  phoneDisplay: rawPhoneDisplay,
  phoneE164: rawPhoneE164,
  phoneHref: `tel:${rawPhoneE164}`,
  smsHref: `sms:${rawPhoneE164}`,
  isPhonePlaceholder:
    rawPhoneDisplay.includes('XXX') || rawPhoneE164 === '+13150000000',
  webhookUrl: rawWebhookUrl,
  // Shown on /privacy/, which stays a noindex draft until all four are set
  legalName: import.meta.env.PUBLIC_LEGAL_BUSINESS_NAME?.trim() || '',
  privacyEmail: import.meta.env.PUBLIC_PRIVACY_EMAIL?.trim() || '',
  mailingAddress: import.meta.env.PUBLIC_MAILING_ADDRESS?.trim() || '',
  policyEffectiveDate: import.meta.env.PUBLIC_POLICY_EFFECTIVE_DATE?.trim() || '',
  defaultAssignedOperator: rawAssignedOperator,
  serviceRegion: 'Syracuse, Onondaga County & Central NY (I-81 / I-90 Corridor)',
  digSafelyUrl: 'https://udigny.org/',
  municipalities: [
    'Syracuse',
    'Cicero',
    'Liverpool',
    'Fayetteville',
    'DeWitt',
    'Baldwinsville',
    'Camillus',
    'Solvay',
    'East Syracuse',
    'Manlius',
  ],
  footerDisclosure:
    'Independent Intake Notice: SyracuseHydrovac.com is an independent local dispatch-request and lead-routing platform connecting contractors, project managers, and municipalities with independent hydro excavation operators serving Onondaga County and Central New York. We do not own or operate hydrovac trucks directly. All quotes, insurance certificates, slurry manifests, and scheduling are confirmed directly between you and the responding contractor.',
} as const;

export const NAV_ITEMS: readonly NavItem[] = [
  {
    label: 'Utility Potholing',
    href: '/utility-potholing-daylighting/',
  },
  {
    label: 'Slot Trenching',
    href: '/slot-trenching-conduit-corridors/',
  },
  {
    label: 'Winter Hydrovac',
    href: '/winter-frozen-ground-hydrovac/',
  },
  {
    label: 'Substation & Basins',
    href: '/substation-pole-holes-catch-basins/',
  },
  {
    label: 'Pricing & FAQ',
    href: '/pricing-faq/',
  },
];

export const CORE_SERVICES: readonly ServiceCardInfo[] = [
  {
    title: 'Utility Potholing & Daylighting',
    href: '/utility-potholing-daylighting/',
    scopeKey: 'utility_potholing',
    tag: 'SUE Level A / Pre-HDD',
    description:
      'Safely expose buried gas, water, sewer, fiber, and high-voltage duct banks before mechanical excavation or horizontal directional drilling (HDD).',
    image: '/images/potholing-trenching.jpg',
    imageAlt:
      'Clean hydrovac pothole exposing intact buried utility pipes and conduits beneath urban asphalt',
  },
  {
    title: 'Slot Trenching & Conduit Corridors',
    href: '/slot-trenching-conduit-corridors/',
    scopeKey: 'slot_trenching',
    tag: '6–12 in. Precision Width',
    description:
      'Narrow, clean-walled trenches for telecom drops, pipe repairs, and utility crossings in congested rights-of-way and urban easements.',
    image: '/images/slot-trenching.jpg',
    imageAlt:
      'Straight-walled narrow 8-inch hydrovac slot trench cut cleanly along an urban Syracuse curb with fiber conduit reel',
  },
  {
    title: 'Winter / Frozen Ground Hydrovac',
    href: '/winter-frozen-ground-hydrovac/',
    scopeKey: 'winter_frozen_ground',
    tag: 'Heated-Water Boilers',
    description:
      'Heated-water lances engineered to cut through Central NY frost lines so your crew stays on schedule through Syracuse freeze cycles.',
    image: '/images/winter-hydrovac.jpg',
    imageAlt:
      'Heated-water hydrovac crew cutting through frozen Central NY snowy ground with steam rising from the lance',
  },
  {
    title: 'Substation, Pole Holes & Catch Basins',
    href: '/substation-pole-holes-catch-basins/',
    scopeKey: 'substation_pole_holes',
    tag: 'Industrial & Municipal',
    description:
      'Precision digging around energized infrastructure, light/utility pole holes, and municipal storm/catch basin cleanouts.',
    image: '/images/substation-catchbasin.jpg',
    imageAlt:
      'Hydrovac truck with boom operating safely near an electrical substation perimeter and municipal catch basin',
  },
];

/**
 * Helper to build a consistent trailing-slash dispatch URL with scope & source_page attribution.
 */
export function buildDispatchHref(options?: {
  scope?: string;
  from?: string;
  winter?: boolean;
}): string {
  const params = new URLSearchParams();
  if (options?.scope) params.set('scope', options.scope);
  if (options?.from) params.set('from', options.from);
  if (options?.winter) params.set('winter', '1');
  const qs = params.toString();
  return qs ? `/dispatch/?${qs}` : '/dispatch/';
}
