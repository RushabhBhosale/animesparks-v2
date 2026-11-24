// Simulates the edge runtime on the dev database: no optimizer, AniList blocked server-side, catalogue supplied by the "browser".
import { createArticle, getArticle } from '../core/articles';
import { imagePlan, processArticleImages } from '../core/engine';
import { createNodeRuntime } from '../server/runtime-node';
const rt = await createNodeRuntime();
try {
  const actor = { type: 'user', id: 'user:edge-sim', scopes: new Set(['read', 'write', 'media', 'publish', 'admin']), projectIds: '*' };
  const blocked: typeof fetch = (input, init) => String(input).includes('graphql.anilist.co') ? Promise.resolve(new Response('blocked', { status: 403 })) : fetch(input, init);
  const edge = { ...rt.base, optimize: undefined, capabilities: new Set(['image-store']), fetch: blocked, actor } as never;
  const body = ['Opening paragraph long enough to be a real introduction for the test article about the new season announcement.', '## What was announced', 'The committee confirmed the schedule and main staff in a new promotional video.', '## Story and staff', 'The series adapts the original novels with a script supervised by the author.', '## Release window', 'The first cour begins next season.'].join('\n\n');
  const created = await createArticle({ ...rt.base, actor: { ...actor, type: 'token' } } as never, 'animesparks', { title: `Edge sim ${Date.now()}: Devils Crest schedule`, bodyMarkdown: body, authorId: undefined, fields: { animeName: "Devils' Crest", articleType: 'news' } });
  const plan = await imagePlan(edge, 'animesparks', created.id);
  console.log('plan:', { clientLookup: plan.clientLookup, searches: plan.searches });
  const withoutCatalog = await processArticleImages(edge, 'animesparks', created.id);
  console.log('no catalogue ->', { queued: withoutCatalog.queued });
  const catalog: Record<string, unknown[]> = {};
  for (const s of plan.searches) catalog[s] = (await (await fetch(plan.endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query: plan.query, variables: { s } }) })).json()).data?.Page?.media || [];
  const r = await processArticleImages(edge, 'animesparks', created.id, { catalog }) as Record<string, unknown>;
  console.log('with catalogue ->', { queued: r.queued, hero: r.hero, inlineAdded: r.inlineAdded, inlineMissing: r.inlineMissing, uploaded: r.uploaded, status: r.status, notes: r.notes });
  const a = await getArticle(edge, 'animesparks', created.id);
  console.log(' hero:', a.mainImage?.asset?.r2Key?.split('/').pop());
  for (const b of (a.body || []).filter(b => b._type === 'image')) console.log(' inline:', b.asset?.r2Key?.split('/').pop(), '|', b.alt);
} finally { await rt.close(); }
