# Syracuse Hydrovac Automation Stack (`n8n` + `SurrealDB` + `Twilio`)

This directory contains ready-to-import backend artifacts matching the exact JSON contract emitted by `/dispatch/` on `syracusehydrovac.com`.

## Contents

- `surrealdb/schema.surql` — `SCHEMAFULL` tables (`leads`, `operators`, `call_events`) in namespace `syracuse_hydrovac`, database `dispatch`. Includes `source_page` attribution on `leads`.
- `surrealdb/seed.example.surql` — Default pre-trial operator intake record (`unassigned_trial`).
- `n8n/hydrovac-dispatch-workflow.json` — Main lead intake webhook: validates payload, enforces Priority A vs. Priority B rules server-side, looks up the active exclusive operator in SurrealDB, persists the lead, and alerts the operator: Priority A leads go out by Twilio SMS plus a backup email, Priority B leads by email. If no alert can be sent, the webhook fails and the website asks the visitor to call.
- `n8n/twilio-missed-call-workflow.json` — Twilio `<Dial action="...">` callback workflow that logs inbound calls to SurrealDB and sends the blueprint missed-call SMS text-back when `DialCallStatus` is `no-answer`, `busy`, or `failed`.
- `twilio/voice-forward.twiml.xml` & `twilio/README.md` — Local `(315)` call forwarding + dual-channel recording configuration.

## Required n8n Environment Variables

| Variable | Description |
| --- | --- |
| `SURREALDB_URL` | Base HTTP URL for SurrealDB (e.g. `https://db.yourdomain.com`) |
| `TWILIO_FROM_NUMBER` | Provisioned local `(315)` Twilio number in E.164 (`+1315...`) |
| `FALLBACK_OPERATOR_PHONE` | Fallback mobile/dispatch cell if no active operator row exists |
| `FALLBACK_OPERATOR_EMAIL` | Fallback dispatch email address |
| `SMTP_FROM_EMAIL` | Verified sender address (e.g. `dispatch@syracusehydrovac.com`) |
| `ACTIVE_OPERATOR_SLUG` | Optional slug for call logging (e.g. `unassigned_trial`) |

## Quick Bootstrap

1. Apply SurrealDB schema & default operator:
   ```bash
   surreal import --endpoint "$SURREALDB_URL" --username root --password "$SURREAL_PASS" \
     --namespace syracuse_hydrovac --database dispatch automation/surrealdb/schema.surql
   surreal import --endpoint "$SURREALDB_URL" --username root --password "$SURREAL_PASS" \
     --namespace syracuse_hydrovac --database dispatch automation/surrealdb/seed.example.surql
   ```
2. Import both JSON files from `automation/n8n/` into n8n, bind your SurrealDB HTTP Basic Auth, Twilio, and SMTP credentials, and activate both workflows.
3. Copy the production webhook URL from **Webhook: Dispatch Form** into `PUBLIC_N8N_WEBHOOK_URL` in your site deployment environment.
