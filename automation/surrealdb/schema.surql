-- ============================================================================
-- Syracuse Hydrovac (syracusehydrovac.com) — SurrealDB SCHEMAFULL Schema
-- Namespace: syracuse_hydrovac | Database: dispatch
-- ============================================================================

DEFINE NAMESPACE IF NOT EXISTS syracuse_hydrovac;
USE NS syracuse_hydrovac;

DEFINE DATABASE IF NOT EXISTS dispatch;
USE DB dispatch;

-- ----------------------------------------------------------------------------
-- 1. leads: Structured hydrovac dispatch form submissions
-- ----------------------------------------------------------------------------
DEFINE TABLE IF NOT EXISTS leads SCHEMAFULL;

DEFINE FIELD IF NOT EXISTS ticket_id              ON leads TYPE string;
DEFINE FIELD IF NOT EXISTS source_domain          ON leads TYPE string DEFAULT 'syracusehydrovac.com';
DEFINE FIELD IF NOT EXISTS lead_type              ON leads TYPE string DEFAULT 'hydrovac_dispatch';
DEFINE FIELD IF NOT EXISTS contact_name           ON leads TYPE string;
DEFINE FIELD IF NOT EXISTS company                ON leads TYPE string;
DEFINE FIELD IF NOT EXISTS phone                  ON leads TYPE string;
DEFINE FIELD IF NOT EXISTS email                  ON leads TYPE string DEFAULT '';
DEFINE FIELD IF NOT EXISTS jobsite_address        ON leads TYPE string DEFAULT '';
DEFINE FIELD IF NOT EXISTS jobsite_zip            ON leads TYPE string;
DEFINE FIELD IF NOT EXISTS dig_safely_811_status  ON leads TYPE string
  ASSERT $value INSIDE ['ticket_active', 'pending_marks', 'not_submitted'];
DEFINE FIELD IF NOT EXISTS service_scope          ON leads TYPE string
  ASSERT $value INSIDE [
    'utility_potholing',
    'slot_trenching',
    'winter_frozen_ground',
    'substation_pole_holes',
    'catch_basin_cleaning',
    'emergency_utility_break'
  ];
DEFINE FIELD IF NOT EXISTS estimated_holes_or_lf  ON leads TYPE string DEFAULT '';
DEFINE FIELD IF NOT EXISTS winter_heated_water    ON leads TYPE bool DEFAULT false;
DEFINE FIELD IF NOT EXISTS truck_access           ON leads TYPE string
  ASSERT $value INSIDE ['road_shoulder', 'tight_yard_alley', 'low_clearance_interior'];
DEFINE FIELD IF NOT EXISTS target_mobilization    ON leads TYPE string
  ASSERT $value INSIDE ['emergency', 'next_48_hours', 'this_week', 'planning_bid'];
DEFINE FIELD IF NOT EXISTS urgency_tier           ON leads TYPE string
  ASSERT $value INSIDE ['PRIORITY_A', 'PRIORITY_B'];
DEFINE FIELD IF NOT EXISTS assigned_operator      ON leads TYPE string DEFAULT 'unassigned_trial';
DEFINE FIELD IF NOT EXISTS source_page            ON leads TYPE option<string>;
DEFINE FIELD IF NOT EXISTS status                 ON leads TYPE string DEFAULT 'new'
  ASSERT $value INSIDE ['new', 'routed', 'accepted', 'closed', 'spam'];
DEFINE FIELD IF NOT EXISTS created_at             ON leads TYPE datetime DEFAULT time::now();
DEFINE FIELD IF NOT EXISTS updated_at             ON leads TYPE datetime DEFAULT time::now();

DEFINE INDEX IF NOT EXISTS idx_leads_ticket_id    ON leads FIELDS ticket_id UNIQUE;
DEFINE INDEX IF NOT EXISTS idx_leads_urgency      ON leads FIELDS urgency_tier;
DEFINE INDEX IF NOT EXISTS idx_leads_operator     ON leads FIELDS assigned_operator;
DEFINE INDEX IF NOT EXISTS idx_leads_zip          ON leads FIELDS jobsite_zip;
DEFINE INDEX IF NOT EXISTS idx_leads_source_page  ON leads FIELDS source_page;
DEFINE INDEX IF NOT EXISTS idx_leads_created_at   ON leads FIELDS created_at;

-- ----------------------------------------------------------------------------
-- 2. operators: Exclusive 14-day trial & monthly flat-rate territory partners
-- ----------------------------------------------------------------------------
DEFINE TABLE IF NOT EXISTS operators SCHEMAFULL;

DEFINE FIELD IF NOT EXISTS slug                   ON operators TYPE string;
DEFINE FIELD IF NOT EXISTS company_name           ON operators TYPE string;
DEFINE FIELD IF NOT EXISTS contact_name           ON operators TYPE string;
DEFINE FIELD IF NOT EXISTS dispatch_phone         ON operators TYPE string;
DEFINE FIELD IF NOT EXISTS dispatch_email         ON operators TYPE string;
-- Private ntfy topic for Priority A push alerts; empty sends them to NTFY_OWNER_TOPIC
DEFINE FIELD IF NOT EXISTS ntfy_topic             ON operators TYPE string DEFAULT '';
DEFINE FIELD IF NOT EXISTS priority_scopes        ON operators TYPE array<string> DEFAULT [];
DEFINE FIELD IF NOT EXISTS mode                   ON operators TYPE string DEFAULT 'trial'
  ASSERT $value INSIDE ['trial', 'exclusive_paid', 'paused'];
DEFINE FIELD IF NOT EXISTS trial_starts_at        ON operators TYPE option<datetime>;
DEFINE FIELD IF NOT EXISTS trial_ends_at          ON operators TYPE option<datetime>;
DEFINE FIELD IF NOT EXISTS active                 ON operators TYPE bool DEFAULT false;
DEFINE FIELD IF NOT EXISTS notes                  ON operators TYPE string DEFAULT '';
DEFINE FIELD IF NOT EXISTS created_at             ON operators TYPE datetime DEFAULT time::now();
DEFINE FIELD IF NOT EXISTS updated_at             ON operators TYPE datetime DEFAULT time::now();

DEFINE INDEX IF NOT EXISTS idx_operators_slug     ON operators FIELDS slug UNIQUE;
DEFINE INDEX IF NOT EXISTS idx_operators_active   ON operators FIELDS active;

-- ----------------------------------------------------------------------------
-- 3. call_events: Inbound Twilio (315) call tracking, recording & voicemail
-- ----------------------------------------------------------------------------
DEFINE TABLE IF NOT EXISTS call_events SCHEMAFULL;

DEFINE FIELD IF NOT EXISTS call_sid               ON call_events TYPE string;
DEFINE FIELD IF NOT EXISTS from_number            ON call_events TYPE string;
DEFINE FIELD IF NOT EXISTS to_number              ON call_events TYPE string;
DEFINE FIELD IF NOT EXISTS forwarded_to           ON call_events TYPE string DEFAULT '';
DEFINE FIELD IF NOT EXISTS call_status            ON call_events TYPE string;
DEFINE FIELD IF NOT EXISTS dial_call_status       ON call_events TYPE string DEFAULT '';
DEFINE FIELD IF NOT EXISTS dial_call_duration     ON call_events TYPE int DEFAULT 0;
DEFINE FIELD IF NOT EXISTS recording_url          ON call_events TYPE string DEFAULT '';
DEFINE FIELD IF NOT EXISTS is_missed              ON call_events TYPE bool DEFAULT false;
DEFINE FIELD IF NOT EXISTS voicemail_url          ON call_events TYPE string DEFAULT '';
DEFINE FIELD IF NOT EXISTS assigned_operator      ON call_events TYPE string DEFAULT 'unassigned_trial';
DEFINE FIELD IF NOT EXISTS created_at             ON call_events TYPE datetime DEFAULT time::now();

DEFINE INDEX IF NOT EXISTS idx_calls_sid          ON call_events FIELDS call_sid UNIQUE;
DEFINE INDEX IF NOT EXISTS idx_calls_created_at   ON call_events FIELDS created_at;
