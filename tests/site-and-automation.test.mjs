import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');

const EXPECTED_ROUTES = [
  '/',
  '/utility-potholing-daylighting/',
  '/slot-trenching-conduit-corridors/',
  '/winter-frozen-ground-hydrovac/',
  '/substation-pole-holes-catch-basins/',
  '/pricing-faq/',
  '/dispatch/',
  '/privacy/',
];

test('Automation artifacts parse cleanly and align with blueprint schema', () => {
  const dispatchWf = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'automation/n8n/hydrovac-dispatch-workflow.json'), 'utf8')
  );
  assert.ok(Array.isArray(dispatchWf.nodes) && dispatchWf.nodes.length >= 6);
  assert.ok(dispatchWf.connections && Object.keys(dispatchWf.connections).length >= 5);

  // Launch is voice, push and email only: no workflow may send SMS
  for (const file of fs.readdirSync(path.join(ROOT, 'automation/n8n'))) {
    const wf = JSON.parse(fs.readFileSync(path.join(ROOT, 'automation/n8n', file), 'utf8'));
    assert.ok(!wf.nodes.some((n) => n.type === 'n8n-nodes-base.twilio'), `${file} sends SMS`);
    // Without a webhookId, n8n registers the webhook at a different URL and every call gets a 404
    for (const n of wf.nodes.filter((n) => n.type === 'n8n-nodes-base.webhook')) {
      assert.ok(n.webhookId, `${file}: "${n.name}" needs a webhookId`);
    }
  }

  const schemaSql = fs.readFileSync(
    path.join(ROOT, 'automation/surrealdb/schema.surql'),
    'utf8'
  );
  const requiredFields = [
    'source_domain',
    'lead_type',
    'contact_name',
    'company',
    'phone',
    'email',
    'jobsite_address',
    'jobsite_zip',
    'dig_safely_811_status',
    'service_scope',
    'estimated_holes_or_lf',
    'winter_heated_water',
    'truck_access',
    'target_mobilization',
    'urgency_tier',
    'assigned_operator',
    'source_page',
  ];
  for (const field of requiredFields) {
    assert.match(schemaSql, new RegExp(`DEFINE FIELD IF NOT EXISTS ${field}\\b`));
  }

  const twiml = fs.readFileSync(
    path.join(ROOT, 'automation/twilio/voice-forward.twiml.xml'),
    'utf8'
  );
  assert.match(twiml, /record="record-from-answer-dual"/);
  assert.match(twiml, /<Say>[^<]*will be recorded[^<]*<\/Say>\s*<Dial/);
});

test('Built dist/ contains all 7 clean-URL pages, sitemap, robots.txt, and valid SEO/trailing-slash links', () => {
  assert.ok(fs.existsSync(DIST), 'dist/ directory must exist (run npm run build first)');
  assert.ok(fs.existsSync(path.join(DIST, 'robots.txt')), 'dist/robots.txt missing');
  assert.ok(fs.existsSync(path.join(DIST, 'sitemap-index.xml')), 'dist/sitemap-index.xml missing');
  assert.ok(fs.existsSync(path.join(DIST, '404.html')), 'dist/404.html missing');

  const titles = new Set();
  const descriptions = new Set();

  for (const route of EXPECTED_ROUTES) {
    const htmlPath =
      route === '/'
        ? path.join(DIST, 'index.html')
        : path.join(DIST, route.replace(/^\/|\/$/g, ''), 'index.html');

    assert.ok(fs.existsSync(htmlPath), `Missing built HTML for ${route} at ${htmlPath}`);
    const html = fs.readFileSync(htmlPath, 'utf8');

    // Unique <title>
    const titleMatch = html.match(/<title>([^<]+)<\/title>/);
    assert.ok(titleMatch && titleMatch[1].trim().length > 10, `Missing <title> on ${route}`);
    assert.ok(!titles.has(titleMatch[1]), `Duplicate <title> on ${route}: ${titleMatch[1]}`);
    titles.add(titleMatch[1]);

    // Unique meta description
    const descMatch = html.match(/<meta\s+name="description"\s+content="([^"]+)"/i);
    assert.ok(descMatch && descMatch[1].trim().length > 30, `Missing meta description on ${route}`);
    assert.ok(
      !descriptions.has(descMatch[1]),
      `Duplicate meta description on ${route}: ${descMatch[1]}`
    );
    descriptions.add(descMatch[1]);

    // Single <h1>
    const h1Matches = html.match(/<h1\b/gi) || [];
    assert.equal(h1Matches.length, 1, `Expected exactly 1 <h1> on ${route}, found ${h1Matches.length}`);

    // Anti-doorway footer disclosure present on every page
    assert.match(html, /Independent Intake Notice:/, `Missing Independent Intake Notice on ${route}`);

    // The site must not promise texting
    assert.doesNotMatch(html, /\bSMS\b|sms_consent|call(?:\s*\/\s*|\s+or\s+|\s+and\s+)text/i, `Texting copy on ${route}`);

    // Valid JSON-LD script blocks
    const ldMatches = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    assert.ok(ldMatches.length >= 1, `Missing JSON-LD on ${route}`);
    for (const m of ldMatches) {
      assert.doesNotThrow(() => JSON.parse(m[1]), `Invalid JSON-LD block on ${route}`);
    }

    // All internal page links must include trailing slashes before ? or #
    const hrefMatches = [...html.matchAll(/<a\b[^>]*\bhref="(\/[^"]*)"/g)];
    for (const m of hrefMatches) {
      const href = m[1];
      const pathname = href.split(/[?#]/)[0];
      // Skip static asset links if any
      if (/\.[a-z0-9]+$/i.test(pathname)) continue;
      assert.ok(
        pathname.endsWith('/'),
        `Internal link without trailing slash on ${route}: href="${href}"`
      );
    }
  }

  // Verify FAQPage schema specifically exists on /pricing-faq/
  const faqHtml = fs.readFileSync(path.join(DIST, 'pricing-faq/index.html'), 'utf8');
  assert.match(faqHtml, /"@type":"FAQPage"/);
});
