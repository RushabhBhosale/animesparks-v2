// Registers AnimeSparks in the production database (additive: cms* collections only) and, when asked,
// mints or revokes a temporary read-only token used to verify the deployed Worker.
import { writeFileSync } from 'node:fs';
import { createToken } from '../core/auth';
import { cms, getProject } from '../core/projects';
import { createNodeRuntime } from '../server/runtime-node';

const rt = await createNodeRuntime();
try {
  const ctx = { ...rt.base, actor: { type: 'user', id: 'user:deploy-check', scopes: new Set(['read', 'write', 'media', 'publish', 'admin']), projectIds: '*' } } as never;
  const p = await getProject(ctx, 'animesparks');
  const cols = (await rt.base.db.listCollections().toArray()).map(c => c.name).filter(n => n.startsWith('cms')).sort();
  console.log(JSON.stringify({
    db: rt.base.db.databaseName, contentDb: p.content.dbName, collections: cols, defaultAuthor: !!p.defaults.authorId, categoryRules: p.categoryRules.length,
    automation: p.automation.enabled, approvalMode: p.publishing.approvalMode, providers: p.media.providers, bucket: p.media.bucket,
    metaDocs: await cms(rt.base).meta.estimatedDocumentCount(), jobs: await cms(rt.base).jobs.estimatedDocumentCount(),
  }, null, 1));
  if (process.argv[2] === 'token') {
    const t = await createToken(ctx, 'animesparks', { name: 'deploy-verification (temporary)', scopes: (process.argv[4] || 'read').split(',') as never });
    writeFileSync(process.argv[3], t.token, { mode: 0o600 });
    console.log('temporary read-only token written');
  }
  if (process.argv[2] === 'revoke') console.log('revoked', (await cms(rt.base).tokens.deleteMany({ name: 'deploy-verification (temporary)' })).deletedCount);
} finally { await rt.close(); }
