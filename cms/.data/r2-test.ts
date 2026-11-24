// One-file round trip against the real bucket: write → read from the public domain → delete.
import { createNodeRuntime } from '../server/runtime-node';
import { getProject } from '../core/projects';
import { engineActor } from '../core/types';
import { publicMediaUrl } from '../core/util';
const rt = await createNodeRuntime();
try {
  const ctx = { ...rt.base, actor: engineActor };
  const project = await getProject(ctx, 'animesparks');
  const storage = ctx.storage(project);
  if (!storage) throw new Error('No R2 credentials resolved (no API token / wrangler login, or no account id).');
  const key = `${project.media.keyPrefix}/_healthcheck/${Date.now()}.txt`;
  const bytes = new TextEncoder().encode('cms storage check');
  await storage.put(key, bytes, 'text/plain');
  const head = await storage.head(key);
  const url = publicMediaUrl(ctx, project, key);
  const res = await fetch(url);
  const body = res.ok ? await res.text() : '';
  await storage.delete(key);
  console.log(JSON.stringify({ storage: storage.kind, key, written: !!head, size: head?.size, publicStatus: res.status, contentType: res.headers.get('content-type'), bodyMatches: body === 'cms storage check', deleted: true }, null, 1));
} finally { await rt.close(); }
