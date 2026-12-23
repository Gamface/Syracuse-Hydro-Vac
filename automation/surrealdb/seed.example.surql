-- ============================================================================
-- Example Seed Data for Syracuse Hydrovac Dispatch Stack
-- Replace placeholder phone/email with your intake line or active trial partner.
-- ============================================================================

USE NS syracuse_hydrovac;
USE DB dispatch;

UPSERT operators:unassigned_trial SET
  slug = 'unassigned_trial',
  company_name = 'Syracuse Hydrovac Owner Intake (Pre-Trial)',
  contact_name = 'Aldra Miller',
  dispatch_phone = '+13150000000',
  dispatch_email = 'dispatch@syracusehydrovac.com',
  priority_scopes = [
    'utility_potholing',
    'slot_trenching',
    'winter_frozen_ground',
    'substation_pole_holes',
    'emergency_utility_break'
  ],
  mode = 'trial',
  active = true,
  notes = 'Default active intake route before assigning a 14-day exclusive Syracuse operator.',
  updated_at = time::now();
