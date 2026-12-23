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
      FALLBACK_OPERATOR_PHONE: '+13155550100',
    });
  const row = { slug: 'acme', dispatch_phone: '+13155550111', dispatch_email: 'ops@acme.test' };
  assert.equal(attach({ status: 'OK', result: [row] }).operator_phone, '+13155550111');
  assert.equal(attach({ error: 'connection refused' }).operator_phone, '+13155550100');
});

test('ticket IDs are unique and bad phone numbers are rejected', () => {
  const lead = runCode(dispatch, VALIDATE, [{ body }]);
  assert.match(lead.ticket_id, /^#SYR-[0-9A-Z]{8,}$/);
  assert.throws(() => runCode(dispatch, VALIDATE, [{ body: { ...body, phone: 'abc' } }]), /phone/);
});

test('missed calls are texted back only when the caller has a number', () => {
  const missed = (From) =>
    runCode(missedCall, 'Parse Twilio Call Payload', [{ body: { From, DialCallStatus: 'no-answer' } }]).is_missed;
  assert.equal(missed('+13155550123'), true);
  assert.equal(missed('anonymous'), false);
});

test('Priority A leads get an SMS and then the backup email', () => {
  const next = (name, output = 0) => dispatch.connections[name].main[output].map((c) => c.node);
  const SMS = 'Twilio SMS: Operator Priority A Alert';
  const EMAIL = 'Email: Operator Lead Details';
  assert.deepEqual(next('IF: Priority A?', 0), [SMS]);
  assert.deepEqual(next('IF: Priority A?', 1), [EMAIL]);
  assert.deepEqual(next(SMS), [EMAIL]);
  for (const name of [SMS, EMAIL]) {
    assert.equal(dispatch.nodes.find((n) => n.name === name).onError, 'continueRegularOutput');
  }
  const names = new Set(dispatch.nodes.map((n) => n.name));
  for (const [from, { main }] of Object.entries(dispatch.connections)) {
    for (const target of [from, ...main.flat().map((c) => c.node)]) assert.ok(names.has(target), target);
  }
});

test('the webhook fails only when no operator alert was sent', () => {
  const confirm = (urgency_tier, email, sms) =>
    runCode(dispatch, 'Confirm Operator Alerted', [email], {
      'Attach Active Operator Route': { urgency_tier, ticket_id: '#SYR-TEST' },
      ...(sms && { 'Twilio SMS: Operator Priority A Alert': sms }),
    });
  const failed = { error: 'failed' };
  const email = { messageId: '<1@test>' };
  const sms = { sid: 'SM1' };
  assert.deepEqual(confirm('PRIORITY_A', email, sms), { sms_sent: true, email_sent: true });
  assert.deepEqual(confirm('PRIORITY_A', email, failed), { sms_sent: false, email_sent: true });
  assert.deepEqual(confirm('PRIORITY_A', failed, sms), { sms_sent: true, email_sent: false });
  assert.throws(() => confirm('PRIORITY_A', failed, failed), /No operator alert/);
  assert.deepEqual(confirm('PRIORITY_B', email), { sms_sent: false, email_sent: true });
  assert.throws(() => confirm('PRIORITY_B', failed), /No operator alert/);
});

test('text consent is recorded only when explicitly given', () => {
  const consent = (sms_consent) => runCode(dispatch, VALIDATE, [{ body: { ...body, sms_consent } }]).sms_consent;
  assert.equal(consent(true), true);
  assert.equal(consent(undefined), false);
  assert.equal(consent('false'), false);
});
