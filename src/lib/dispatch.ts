export type DigSafelyStatus =
  | 'ticket_active'
  | 'pending_marks'
  | 'not_submitted';

export type ServiceScope =
  | 'utility_potholing'
  | 'slot_trenching'
  | 'winter_frozen_ground'
  | 'substation_pole_holes'
  | 'catch_basin_cleaning'
  | 'emergency_utility_break';

export type TruckAccess =
  | 'road_shoulder'
  | 'tight_yard_alley'
  | 'low_clearance_interior';

export type TargetMobilization =
  | 'emergency'
  | 'next_48_hours'
  | 'this_week'
  | 'planning_bid';

export type UrgencyTier = 'PRIORITY_A' | 'PRIORITY_B';

export interface DispatchFormInput {
  contact_name: string;
  company: string;
  phone: string;
  email?: string;
  jobsite_location: string;
  dig_safely_811_status: DigSafelyStatus;
  service_scope: ServiceScope;
  estimated_holes_or_lf?: string;
  winter_heated_water: boolean;
  truck_access: TruckAccess;
  target_mobilization: TargetMobilization;
  sms_consent?: boolean;
  source_page?: string;
}

export interface DispatchLeadPayload {
  source_domain: string;
  lead_type: 'hydrovac_dispatch';
  contact_name: string;
  company: string;
  phone: string;
  email: string;
  jobsite_address: string;
  jobsite_zip: string;
  dig_safely_811_status: DigSafelyStatus;
  service_scope: ServiceScope;
  estimated_holes_or_lf: string;
  winter_heated_water: boolean;
  truck_access: TruckAccess;
  target_mobilization: TargetMobilization;
  urgency_tier: UrgencyTier;
  /** Agreed to texts from Syracuse Hydrovac only; does not extend to operators */
  sms_consent: boolean;
  assigned_operator: string;
  source_page?: string;
}

export interface DispatchConfig {
  sourceDomain?: string;
  assignedOperator?: string;
}

const VALID_SCOPES: ReadonlySet<string> = new Set<ServiceScope>([
  'utility_potholing',
  'slot_trenching',
  'winter_frozen_ground',
  'substation_pole_holes',
  'catch_basin_cleaning',
  'emergency_utility_break',
]);

const HIGH_RISK_UTILITY_KEYWORDS =
  /\b(substation|switchyard|energized|high[- ]?voltage|gas\s*main|high[- ]?pressure|fiber|trunk\s*line|live\s*line)\b/i;

/**
 * Extracts a 5-digit US ZIP code from an address or bare ZIP input.
 */
export function extractZipCode(location: string): string {
  const trimmed = (location || '').trim();
  // Use the last match: a 5-digit house number can precede the ZIP.
  const matches = [...trimmed.matchAll(/\b(\d{5})(?:-\d{4})?\b/g)];
  return matches.at(-1)?.[1] ?? '';
}

/**
 * Normalizes a US 10- or 11-digit phone number into E.164 (+1XXXXXXXXXX).
 * Returns empty string if input does not contain a valid 10-digit US number.
 */
export function normalizeUsPhone(raw: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  if (digits.length === 10) {
    return `+1${digits}`;
  }
  if (digits.length === 11 && digits.startsWith('1')) {
    return `+${digits}`;
  }
  return '';
}

/**
 * Normalizes an internal source page path so analytics/CRM stay consistent with trailing slashes.
 */
export function sanitizeSourcePage(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;

  let pathname = trimmed;
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      pathname = new URL(trimmed).pathname;
    } catch {
      return undefined;
    }
  }

  // Strip query/hash fragments and enforce leading + trailing slash
  pathname = pathname.split(/[?#]/)[0] || '/';
  if (!pathname.startsWith('/')) {
    pathname = `/${pathname}`;
  }
  if (pathname !== '/' && !pathname.endsWith('/')) {
    pathname = `${pathname}/`;
  }
  return pathname;
}

/**
 * Classifies a dispatch request into PRIORITY_A (immediate SMS + call alert)
 * or PRIORITY_B (standard quote queue) using Section 3 blueprint routing rules.
 */
export function classifyUrgencyTier(input: {
  target_mobilization: TargetMobilization;
  dig_safely_811_status: DigSafelyStatus;
  service_scope: ServiceScope;
  estimated_holes_or_lf?: string;
}): UrgencyTier {
  if (
    input.target_mobilization === 'emergency' ||
    input.target_mobilization === 'next_48_hours'
  ) {
    return 'PRIORITY_A';
  }

  if (input.dig_safely_811_status === 'ticket_active') {
    return 'PRIORITY_A';
  }

  if (
    input.service_scope === 'substation_pole_holes' ||
    input.service_scope === 'emergency_utility_break'
  ) {
    return 'PRIORITY_A';
  }

  if (
    input.estimated_holes_or_lf &&
    HIGH_RISK_UTILITY_KEYWORDS.test(input.estimated_holes_or_lf)
  ) {
    return 'PRIORITY_A';
  }

  return 'PRIORITY_B';
}

/**
 * Validates and builds the exact JSON webhook payload expected by n8n & SurrealDB.
 */
export function buildDispatchPayload(
  input: DispatchFormInput,
  config: DispatchConfig = {}
): DispatchLeadPayload {
  const location = input.jobsite_location.trim();
  const normalizedPhone = normalizeUsPhone(input.phone) || input.phone.trim();
  const zip = extractZipCode(location);
  const urgencyTier = classifyUrgencyTier({
    target_mobilization: input.target_mobilization,
    dig_safely_811_status: input.dig_safely_811_status,
    service_scope: input.service_scope,
    estimated_holes_or_lf: input.estimated_holes_or_lf,
  });

  const payload: DispatchLeadPayload = {
    source_domain: config.sourceDomain || 'syracusehydrovac.com',
    lead_type: 'hydrovac_dispatch',
    contact_name: input.contact_name.trim(),
    company: input.company.trim(),
    phone: normalizedPhone,
    email: (input.email || '').trim(),
    jobsite_address: location,
    jobsite_zip: zip || location,
    dig_safely_811_status: input.dig_safely_811_status,
    service_scope: input.service_scope,
    estimated_holes_or_lf: (input.estimated_holes_or_lf || '').trim(),
    winter_heated_water: Boolean(input.winter_heated_water),
    truck_access: input.truck_access,
    target_mobilization: input.target_mobilization,
    urgency_tier: urgencyTier,
    sms_consent: input.sms_consent === true,
    assigned_operator: config.assignedOperator || 'unassigned_trial',
  };

  const cleanSourcePage = sanitizeSourcePage(input.source_page);
  if (cleanSourcePage) {
    payload.source_page = cleanSourcePage;
  }

  return payload;
}

/**
 * Accepts a ticket ID from the webhook response only if it is a plain token safe to display.
 */
export function sanitizeTicketId(value: unknown): string {
  return typeof value === 'string' && /^#?[\w-]{1,40}$/.test(value) ? value : '';
}

/**
 * Validates whether a query-string scope value matches a supported ServiceScope.
 */
export function isValidServiceScope(value: string | null): value is ServiceScope {
  return Boolean(value && VALID_SCOPES.has(value));
}

/**
 * Generates a realistic dry-run preview confirmation ticket (e.g. #SYR-TEST-1042)
 * when PUBLIC_N8N_WEBHOOK_URL is intentionally left empty pre-launch.
 */
export function generateDryRunLeadId(seed?: number): string {
  const num =
    typeof seed === 'number'
      ? Math.abs(Math.floor(seed)) % 9000 + 1000
      : Math.floor(1000 + Math.random() * 9000);
  return `#SYR-TEST-${num}`;
}
