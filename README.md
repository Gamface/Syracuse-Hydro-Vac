# Syracuse Hydrovac (`syracusehydrovac.com`)

Anti-doorway B2B hydro excavation dispatch website (Astro 5 static build + Vanilla CSS) paired with an importable **n8n + SurrealDB + Twilio** lead-routing and call-tracking stack for Syracuse, Onondaga County, and the I-81 / I-90 Central NY corridor.

## Site Architecture (7 Clean-URL Pages)

All routes compile to directory-based static HTML (`trailingSlash: 'always'`, `build.format: 'directory'`) for zero-redirect deployment on Cloudflare Pages and Netlify:

1. `/` — Home (Hero, Trust/Fit Bar, 4 Core Capabilities, 3-Step How It Works, Quick Spec Matrix)
2. `/utility-potholing-daylighting/` — Utility Potholing & Daylighting
3. `/slot-trenching-conduit-corridors/` — Slot Trenching & Conduit Corridors
4. `/winter-frozen-ground-hydrovac/` — Winter / Frozen Ground Heated-Water Hydrovac
5. `/substation-pole-holes-catch-basins/` — Substation, Pole Holes & Catch Basin Cleaning
6. `/pricing-faq/` — Subcontractor Readiness & Pricing FAQ (`FAQPage` JSON-LD)
7. `/dispatch/` — 2-Step Fast Hydrovac Dispatch Request (Priority A/B routing + `source_page` attribution)

## Local Development & Verification

```bash
npm install
npm run dev        # Start local Astro dev server
npm run check      # Astro + TypeScript strict typecheck
npm run build      # Build static site into dist/
npm test           # Run dispatch unit tests, automation validation & dist/ SEO audit
npm run preview    # Preview built dist/ output
```

## Single-Location Pre-Launch Swap Checklist

Copy `.env.example` to `.env` (or configure these environment variables in Cloudflare Pages / Netlify):

```env
PUBLIC_DISPATCH_PHONE_DISPLAY="(315) 555-0199"
PUBLIC_DISPATCH_PHONE_E164="+13155550199"
PUBLIC_N8N_WEBHOOK_URL="https://n8n.yourdomain.com/webhook/syracuse-hydrovac-dispatch"
PUBLIC_ASSIGNED_OPERATOR="unassigned_trial"
PUBLIC_LEGAL_BUSINESS_NAME=""
PUBLIC_PRIVACY_EMAIL=""
PUBLIC_MAILING_ADDRESS=""
PUBLIC_POLICY_EFFECTIVE_DATE=""
```

- **Privacy policy:** `/privacy/` shows a draft notice and is `noindex` until all four policy variables are set. Have it reviewed before setting them.
- **Dry-Run Preview Mode:** When `PUBLIC_N8N_WEBHOOK_URL` is left empty, submitting `/dispatch/` validates all fields, calculates `PRIORITY_A` / `PRIORITY_B`, generates a test ticket (`#SYR-TEST-XXXX`), and prints the exact JSON webhook payload including `source_page` so you can verify UX and field mapping before turning n8n live.
- **Automation Stack:** See [automation/README.md](./automation/README.md) for SurrealDB schema import, n8n workflow import, and Twilio `(315)` call-forwarding setup.
