# Syracuse Hydrovac Automation Stack (`n8n` + `SurrealDB` + `Twilio` Voice + `ntfy`)

This directory contains ready-to-import backend artifacts matching the exact JSON contract emitted by `/dispatch/` on `syracusehydrovac.com`.

## Contents

- `surrealdb/schema.surql` — `SCHEMAFULL` tables (`leads`, `operators`, `call_events`) in namespace `syracuse_hydrovac`, database `dispatch`. Includes `source_page` attribution on `leads`.
- `surrealdb/seed.example.surql` — Default pre-trial operator intake record (`unassigned_trial`).
- `n8n/hydrovac-dispatch-workflow.json` — Main lead intake webhook: validates payload, enforces Priority A vs. Priority B rules server-side, looks up the active exclusive operator in SurrealDB, persists the lead, and alerts the operator: Priority A leads go out as an ntfy push alert plus an email, Priority B leads by email. If no alert can be sent, the webhook fails and the website asks the visitor to call.
- `n8n/twilio-missed-call-workflow.json` — Twilio `<Dial action="...">` callback workflow that logs inbound calls to SurrealDB. When a call is missed, it plays a voicemail prompt and sends you an ntfy alert, then a second alert if the caller leaves a voicemail.
- `twilio/voice-forward.twiml.xml` & `twilio/README.md` — Local `(315)` call forwarding + dual-channel recording configuration.

## Required n8n Environment Variables

| Variable | Description |
| --- | --- |
| `SURREALDB_URL` | Base HTTP URL for SurrealDB (e.g. `https://db.yourdomain.com`) |
| `NTFY_URL` | Base URL of your ntfy server, with no topic (e.g. `https://ntfy.yourdomain.com`) |
| `NTFY_OWNER_TOPIC` | Your private topic. Gets missed-call and voicemail alerts, plus Priority A leads when the active operator has no `ntfy_topic` |
| `FALLBACK_OPERATOR_EMAIL` | Fallback dispatch email address |
| `SMTP_FROM_EMAIL` | Verified sender address (e.g. `dispatch@syracusehydrovac.com`) |
| `ACTIVE_OPERATOR_SLUG` | Optional slug for call logging (e.g. `unassigned_trial`) |

## ntfy Alerts

Alerts contain customer names and phone numbers, so topics must not be public:

1. Self-host ntfy with `auth-default-access: deny-all`, or use reserved topics on ntfy.sh.
2. In n8n, create a Header Auth credential with name `Authorization` and value `Bearer <ntfy access token>`. Select it on all three ntfy nodes.
3. Give each operator their own `ntfy_topic` in the `operators` table and read access to that topic only. Remove their access when a trial ends.
4. Install the ntfy app on each phone, subscribe to the topic, and allow notifications. On a self-hosted server, iPhones need `upstream-base-url` set for instant alerts.

No SMS is sent. Carriers prohibit third-party lead generation texting, so get written approval from the carrier before adding it.

## Quick Bootstrap

1. Apply SurrealDB schema & default operator:
   ```bash
   surreal import --endpoint "$SURREALDB_URL" --username root --password "$SURREAL_PASS" \
     --namespace syracuse_hydrovac --database dispatch automation/surrealdb/schema.surql
   surreal import --endpoint "$SURREALDB_URL" --username root --password "$SURREAL_PASS" \
     --namespace syracuse_hydrovac --database dispatch automation/surrealdb/seed.example.surql
   ```
2. Import both JSON files from `automation/n8n/` into n8n, bind your SurrealDB HTTP Basic Auth, ntfy Header Auth, and SMTP credentials, and activate both workflows.
3. Copy the production webhook URL from **Webhook: Dispatch Form** into `PUBLIC_N8N_WEBHOOK_URL` in your site deployment environment.
