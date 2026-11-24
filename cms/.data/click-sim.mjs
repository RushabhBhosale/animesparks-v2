// Does exactly what the dashboard's "Process images" button does: plan → catalogue lookups → hand over to the Worker.
import { readFileSync } from 'node:fs';
const [base, tokenFile, id] = process.argv.slice(2);
const headers = { authorization: `Bearer ${readFileSync(tokenFile, 'utf8')}`, 'content-type': 'application/json' };
const api = `${base}/api/projects/animesparks/articles/${id}`;
const plan = await (await fetch(`${api}/image-plan`, { headers })).json();
console.log('plan:', JSON.stringify({ clientLookup: plan.clientLookup, searches: plan.searches, error: plan.error }));
const catalog = {};
for (const s of plan.searches || []) { catalog[s] = (await (await fetch(plan.endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query: plan.query, variables: { s } }) })).json()).data?.Page?.media || []; await new Promise(r => setTimeout(r, 500)); }
const started = Date.now();
const res = await fetch(`${api}/images`, { method: 'POST', headers, body: JSON.stringify({ catalog }) });
const r = await res.json();
console.log(`process images -> HTTP ${res.status} in ${((Date.now() - started) / 1000).toFixed(1)}s`);
console.log(JSON.stringify(r.error || { queued: r.queued, hero: r.hero, inlineAdded: r.inlineAdded, inlineMissing: r.inlineMissing, uploaded: r.uploaded, reused: r.reused, status: r.status, remaining: (r.remainingIssues || []).map(i => i.message), notes: r.notes }, null, 1));
const a = await (await fetch(api, { headers })).json();
for (const b of (a.body || []).filter(b => b._type === 'image')) { const h = await fetch(b.asset.publicUrl, { method: 'HEAD' }); console.log(' inline:', b.asset.publicUrl, '| public', h.status, h.headers.get('content-type'), h.headers.get('content-length') + 'B', '| alt:', b.alt); }
