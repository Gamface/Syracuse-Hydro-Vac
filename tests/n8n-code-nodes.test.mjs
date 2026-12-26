import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const load = (file) =>
  JSON.parse(fs.readFileSync(new URL(`../automation/n8n/${file}`, import.meta.url), 'utf8'));
const dispatch = load('hydrovac-dispatch-workflow.json');
const missedCall = load('twilio-missed-call-workflow.json');

function runCode(workflow, name, items, upstream = {}, env = {}) {
  const { jsCode } = workflow.nodes.find((n) => n.name === name).parameters;
  const wrap = (list) => ({ first: () => ({ json: list[0] }), all: () => list.map((json) => ({ json })) });
  return new Function('$input', '$', '$env', jsCode)(wrap(items), (n) => wrap([upstream[n]]), env)[0].json;
}

const body = {
  contact_name: 'Test',
  company: 'Test Co',
  phone: '315-555-0123',
  jobsite_zip: '13202',
  service_scope: 'utility_potholing',
  target_mobilization: 'planning_bid',
  dig_safely_811_status: 'not_submitted',
};
const VALIDATE = 'Validate & Classify Lead';

test('active operator from SurrealDB is used, with fallback when lookup fails', () => {
  const lead = runCode(dispatch, VALIDATE, [{ body }]);
  const attach = (response) =>
    runCode(dispatch, 'Attach Active Operator Route', [response], { [VALIDATE]: lead }, {
      NTFY_OWNER_TOPIC: 'owner-topic',
    });
  const row = { slug: 'acme', dispatch_phone: '+13155550111', dispatch_email: 'ops@acme.test', ntfy_topic: 'acme-topic' };
  assert.equal(attach({ status: 'OK', result: [row] }).operator_ntfy_topic, 'acme-topic');
  assert.equal(attach({ error: 'connection refused' }).operator_ntfy_topic, 'owner-topic');
});

test('ticket IDs are unique and bad phone numbers are rejected', () => {
  const lead = runCode(dispatch, VALIDATE, [{ body }]);
  assert.match(lead.ticket_id, /^#SYR-[0-9A-Z]{8,}$/);
  assert.throws(() => runCode(dispatch, VALIDATE, [{ body: { ...body, phone: 'abc' } }]), /phone/);
});

// Evaluates an n8n "={{ ... }}" expression
const evaluate = (expr, upstream, env = {}) =>
  new Function('$', '$env', `return (${expr.slice(4, -3)})`)((n) => ({ first: () => ({ json: upstream[n] }) }), env);
const param = (workflow, name, key) => workflow.nodes.find((n) => n.name === name).parameters[key];

test('missed calls go to voicemail and alert the owner', () => {
  const PARSE = 'Parse Twilio Call Payload';
  const parse = (From, DialCallStatus) => runCode(missedCall, PARSE, [{ body: { From, DialCallStatus } }]);
  const alert = (json) =>
    JSON.parse(evaluate(param(missedCall, 'ntfy: Missed Call Alert', 'jsonBody'), { [PARSE]: json }, { NTFY_OWNER_TOPIC: 'owner' }));

  const missed = parse('+13155550123', 'no-answer');
  assert.equal(missed.is_missed, true);
  assert.match(missed.twiml, /<Record action="syracuse-hydrovac-voicemail"/);
  assert.equal(alert(missed).topic, 'owner');
  assert.equal(alert(missed).click, 'tel:+13155550123');

  const anonymous = parse('anonymous', 'busy');
  assert.equal(anonymous.is_missed, true);
  assert.equal(alert(anonymous).click, undefined);

  const answered = parse('+13155550123', 'completed');
  assert.equal(answered.is_missed, false);
  assert.doesNotMatch(answered.twiml, /<Record/);
});

test('voicemail alerts link only to Twilio recordings', () => {
  const PARSE = 'Parse Voicemail';
  const alert = (RecordingUrl) => {
    const json = runCode(missedCall, PARSE, [{ body: { CallSid: 'CA1', From: '+13155550123', RecordingUrl, RecordingDuration: '14' } }]);
    return JSON.parse(evaluate(param(missedCall, 'ntfy: Voicemail Alert', 'jsonBody'), { [PARSE]: json }, { NTFY_OWNER_TOPIC: 'owner' }));
  };
  const url = 'https://api.twilio.com/2010-04-01/Accounts/AC1/Recordings/RE1';
  assert.equal(alert(url).click, url);
  assert.match(alert(url).message, /14 second voicemail/);
  assert.equal(alert('https://evil.test/x').click, undefined);
});

test('Priority A push alert goes to the operator topic with a tap-to-call link', () => {
  const lead = runCode(dispatch, VALIDATE, [{ body }]);
  const alert = JSON.parse(
    evaluate(param(dispatch, 'ntfy: Operator Priority A Alert', 'jsonBody'), {
      'Attach Active Operator Route': { ...lead, operator_ntfy_topic: 'acme-topic' },
    })
  );
  assert.equal(alert.topic, 'acme-topic');
  assert.equal(alert.click, 'tel:+13155550123');
  assert.match(alert.message, /Test Co/);
});

test('Priority A leads get a push alert and then the email', () => {
  const next = (name, output = 0) => dispatch.connections[name].main[output].map((c) => c.node);
  const PUSH = 'ntfy: Operator Priority A Alert';
  const EMAIL = 'Email: Operator Lead Details';
  assert.deepEqual(next('IF: Priority A?', 0), [PUSH]);
  assert.deepEqual(next('IF: Priority A?', 1), [EMAIL]);
  assert.deepEqual(next(PUSH), [EMAIL]);
  for (const name of [PUSH, EMAIL]) {
    assert.equal(dispatch.nodes.find((n) => n.name === name).onError, 'continueRegularOutput');
  }
  for (const wf of [dispatch, missedCall]) {
    const names = new Set(wf.nodes.map((n) => n.name));
    for (const [from, { main }] of Object.entries(wf.connections)) {
      for (const target of [from, ...main.flat().map((c) => c.node)]) assert.ok(names.has(target), target);
    }
  }
});

test('the webhook fails only when no operator alert was sent', () => {
  const confirm = (urgency_tier, email, push) =>
    runCode(dispatch, 'Confirm Operator Alerted', [email], {
      'Attach Active Operator Route': { urgency_tier, ticket_id: '#SYR-TEST' },
      ...(push && { 'ntfy: Operator Priority A Alert': push }),
    });
  const failed = { error: 'failed' };
  const email = { messageId: '<1@test>' };
  const push = { id: 'n1' };
  assert.deepEqual(confirm('PRIORITY_A', email, push), { push_sent: true, email_sent: true });
  assert.deepEqual(confirm('PRIORITY_A', email, failed), { push_sent: false, email_sent: true });
  assert.deepEqual(confirm('PRIORITY_A', failed, push), { push_sent: true, email_sent: false });
  assert.throws(() => confirm('PRIORITY_A', failed, failed), /No operator alert/);
  assert.deepEqual(confirm('PRIORITY_B', email), { push_sent: false, email_sent: true });
  assert.throws(() => confirm('PRIORITY_B', failed), /No operator alert/);
});

test('retention deletes only records older than 12 months', () => {
  const retention = load('data-retention-workflow.json');
  const run = (name, items, upstream = {}) => {
    const { jsCode } = retention.nodes.find((n) => n.name === name).parameters;
    const wrap = (list) => ({ first: () => ({ json: list[0] }), all: () => list.map((json) => ({ json })) });
    return new Function('$input', '$', jsCode)(wrap(items), (n) => wrap([upstream[n]])).map((i) => i.json);
  };
  const [recordings, calls] = run('Compute Cutoff', [{}]);
  const ageDays = (Date.now() - new Date(recordings.cutoff)) / 86400000;
  assert.ok(ageDays > 364 && ageDays < 367, String(ageDays));
  assert.deepEqual([recordings.kind, calls.kind], ['Recordings', 'Calls']);

  const at = (offsetMs) => new Date(new Date(recordings.cutoff).getTime() + offsetMs).toUTCString();
  const sid = (prefix, digit) => prefix + digit.repeat(32);
  const picked = run(
    'Pick Expired Records',
    [
      { recordings: [{ sid: sid('RE', '1'), date_created: at(-60000) }, { sid: sid('RE', '2'), date_created: at(60000) }, { sid: sid('RE', '3') }] },
      { calls: [{ sid: sid('CA', '1'), start_time: at(-60000) }, { sid: '../x', start_time: at(-60000) }] },
      { error: 'timeout' },
    ],
    { 'Compute Cutoff': recordings }
  );
  assert.deepEqual(picked, [
    { kind: 'Recordings', sid: sid('RE', '1') },
    { kind: 'Calls', sid: sid('CA', '1') },
  ]);

  const failures = (...items) => run('Find Failures', items);
  assert.deepEqual(failures({ status: 'OK', result: [] }, { statusCode: 204 }, { statusCode: 404 }, { recordings: [] }), []);
  assert.deepEqual(failures({ status: 'ERR', result: 'x' }, { statusCode: 401 }, { error: 'timeout' }), [{ failed: 3 }]);

  const names = new Set(retention.nodes.map((n) => n.name));
  for (const [from, { main }] of Object.entries(retention.connections)) {
    for (const target of [from, ...main.flat().map((c) => c.node)]) assert.ok(names.has(target), target);
  }
  const months = retention.nodes.find((n) => n.name === 'Compute Cutoff').parameters.jsCode.match(/RETENTION_MONTHS = (\d+)/)[1];
  const policy = fs.readFileSync(new URL('../src/pages/privacy.astro', import.meta.url), 'utf8');
  assert.match(policy, new RegExp(`for ${months} months`));
});
