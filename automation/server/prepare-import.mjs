// Runs inside the n8n container during setup. Writes import files that already
// have the SurrealDB and ntfy credentials attached to the right nodes.
import fs from 'node:fs';

const [src, out] = process.argv.slice(2);
const { SURREAL_PASS, NTFY_TOKEN } = process.env;
if (!src || !out || !SURREAL_PASS || !NTFY_TOKEN) throw new Error('Missing arguments or credentials');

const surreal = { id: 'hydrovacSurreal1', name: 'SurrealDB', type: 'httpBasicAuth' };
const ntfy = { id: 'hydrovacNtfy0001', name: 'ntfy', type: 'httpHeaderAuth' };
const workflowIds = {
  'hydrovac-dispatch-workflow.json': 'hydrovacDispatch',
  'twilio-missed-call-workflow.json': 'hydrovacMissed01',
  'data-retention-workflow.json': 'hydrovacCleanup1',
};

fs.mkdirSync(`${out}/workflows`, { recursive: true });
fs.writeFileSync(
  `${out}/credentials.json`,
  JSON.stringify([
    { ...surreal, data: { user: 'root', password: SURREAL_PASS } },
    { ...ntfy, data: { name: 'Authorization', value: `Bearer ${NTFY_TOKEN}` } },
  ]),
  { mode: 0o600 }
);

for (const [file, id] of Object.entries(workflowIds)) {
  const workflow = JSON.parse(fs.readFileSync(`${src}/${file}`, 'utf8'));
  for (const node of workflow.nodes) {
    const cred = node.name.startsWith('SurrealDB:') ? surreal : node.name.startsWith('ntfy:') ? ntfy : null;
    if (cred) node.credentials = { [cred.type]: { id: cred.id, name: cred.name } };
  }
  fs.writeFileSync(`${out}/workflows/${file}`, JSON.stringify({ ...workflow, id, active: false }));
}
