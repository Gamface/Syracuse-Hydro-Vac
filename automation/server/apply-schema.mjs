// Runs inside the n8n container during setup, which can reach the database.
// `surreal import` is not used because it skips defaults and needs a special header.
import fs from 'node:fs';

const res = await fetch(`${process.env.SURREALDB_URL}/sql`, {
  method: 'POST',
  headers: {
    Accept: 'application/json',
    Authorization: `Basic ${Buffer.from(`root:${process.env.SURREAL_PASS}`).toString('base64')}`,
  },
  body: fs.readFileSync('/schema.surql', 'utf8'),
});
const results = await res.json();
if (!res.ok) throw new Error(JSON.stringify(results));
const failed = results.filter((r) => r.status !== 'OK');
if (failed.length) throw new Error(JSON.stringify(failed, null, 2));
console.log(`Schema applied (${results.length} statements).`);
