import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildDispatchPayload,
  classifyUrgencyTier,
  extractZipCode,
  generateDryRunLeadId,
  normalizeUsPhone,
  sanitizeSourcePage,
  sanitizeTicketId,
} from '../src/lib/dispatch.ts';

test('normalizeUsPhone converts 10- and 11-digit US numbers to E.164', () => {
  assert.equal(normalizeUsPhone('(315) 555-0192'), '+13155550192');
  assert.equal(normalizeUsPhone('1-315-555-0192'), '+13155550192');
  assert.equal(normalizeUsPhone('315.555.0192'), '+13155550192');
  assert.equal(normalizeUsPhone('555-1234'), '');
});

test('extractZipCode extracts 5-digit ZIP from full address or bare ZIP', () => {
  assert.equal(extractZipCode('13202'), '13202');
  assert.equal(extractZipCode('400 S Salina St, Syracuse, NY 13202'), '13202');
  assert.equal(extractZipCode('Cicero, NY 13039-1234'), '13039');
  assert.equal(extractZipCode('Syracuse Downtown'), '');
  assert.equal(extractZipCode('12345 Main St, Syracuse, NY 13202'), '13202');
});

test('sanitizeTicketId rejects anything but a plain token', () => {
  assert.equal(sanitizeTicketId('#SYR-1234'), '#SYR-1234');
  assert.equal(sanitizeTicketId('<img src=x>'), '');
  assert.equal(sanitizeTicketId(undefined), '');
});

test('sanitizeSourcePage enforces leading and trailing slash on internal paths', () => {
  assert.equal(sanitizeSourcePage('/winter-frozen-ground-hydrovac/'), '/winter-frozen-ground-hydrovac/');
  assert.equal(sanitizeSourcePage('/winter-frozen-ground-hydrovac'), '/winter-frozen-ground-hydrovac/');
  assert.equal(
    sanitizeSourcePage('https://syracusehydrovac.com/utility-potholing-daylighting?utm=test'),
    '/utility-potholing-daylighting/'
  );
  assert.equal(sanitizeSourcePage('/'), '/');
  assert.equal(sanitizeSourcePage(''), undefined);
});

test('classifyUrgencyTier routes Priority A triggers accurately', () => {
  // Emergency mobilization
  assert.equal(
    classifyUrgencyTier({
      target_mobilization: 'emergency',
      dig_safely_811_status: 'not_submitted',
      service_scope: 'catch_basin_cleaning',
    }),
    'PRIORITY_A'
  );

  // Within 48 hours
  assert.equal(
    classifyUrgencyTier({
      target_mobilization: 'next_48_hours',
      dig_safely_811_status: 'pending_marks',
      service_scope: 'slot_trenching',
    }),
    'PRIORITY_A'
  );

  // Active 811 ticket ready
  assert.equal(
    classifyUrgencyTier({
      target_mobilization: 'this_week',
      dig_safely_811_status: 'ticket_active',
      service_scope: 'utility_potholing',
    }),
    'PRIORITY_A'
  );

  // Substation scope
  assert.equal(
    classifyUrgencyTier({
      target_mobilization: 'planning_bid',
      dig_safely_811_status: 'not_submitted',
      service_scope: 'substation_pole_holes',
    }),
    'PRIORITY_A'
  );

  // High-risk gas/fiber keyword in scope estimate
  assert.equal(
    classifyUrgencyTier({
      target_mobilization: 'this_week',
      dig_safely_811_status: 'pending_marks',
      service_scope: 'slot_trenching',
      estimated_holes_or_lf: 'Exposing live fiber trunk line',
    }),
    'PRIORITY_A'
  );
});

test('classifyUrgencyTier routes standard planned work to PRIORITY_B', () => {
  assert.equal(
    classifyUrgencyTier({
      target_mobilization: 'this_week',
      dig_safely_811_status: 'pending_marks',
      service_scope: 'catch_basin_cleaning',
      estimated_holes_or_lf: '4 commercial storm basins',
    }),
    'PRIORITY_B'
  );

  assert.equal(
    classifyUrgencyTier({
      target_mobilization: 'planning_bid',
      dig_safely_811_status: 'not_submitted',
      service_scope: 'slot_trenching',
      estimated_holes_or_lf: '120 LF courtyard trench',
    }),
    'PRIORITY_B'
  );
});

test('buildDispatchPayload produces exact blueprint JSON schema including source_page', () => {
  const payload = buildDispatchPayload({
    contact_name: 'Mike Kowalski',
    company: 'CNY Civil Contracting',
    phone: '(315) 555-0192',
    email: 'mkowalski@example.com',
    jobsite_location: '400 S Salina St, Syracuse, NY 13202',
    dig_safely_811_status: 'ticket_active',
    service_scope: 'utility_potholing',
    estimated_holes_or_lf: '8 potholes, 6-8 ft depth',
    winter_heated_water: true,
    truck_access: 'road_shoulder',
    target_mobilization: 'next_48_hours',
    source_page: '/utility-potholing-daylighting/',
  });

  assert.deepEqual(payload, {
    source_domain: 'syracusehydrovac.com',
    lead_type: 'hydrovac_dispatch',
    contact_name: 'Mike Kowalski',
    company: 'CNY Civil Contracting',
    phone: '+13155550192',
    email: 'mkowalski@example.com',
    jobsite_address: '400 S Salina St, Syracuse, NY 13202',
    jobsite_zip: '13202',
    dig_safely_811_status: 'ticket_active',
    service_scope: 'utility_potholing',
    estimated_holes_or_lf: '8 potholes, 6-8 ft depth',
    winter_heated_water: true,
    truck_access: 'road_shoulder',
    target_mobilization: 'next_48_hours',
    urgency_tier: 'PRIORITY_A',
    sms_consent: false,
    assigned_operator: 'unassigned_trial',
    source_page: '/utility-potholing-daylighting/',
  });
});

test('generateDryRunLeadId formats #SYR-TEST-XXXX cleanly', () => {
  assert.equal(generateDryRunLeadId(42), '#SYR-TEST-1042');
  assert.match(generateDryRunLeadId(), /^#SYR-TEST-\d{4}$/);
});
