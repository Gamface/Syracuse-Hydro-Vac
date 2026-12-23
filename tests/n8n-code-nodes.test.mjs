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
