// Read-only look at the production CMS queue.
import { readFileSync } from 'node:fs';
import { MongoClient } from 'mongodb';
const uri = JSON.parse(readFileSync('../.dev.vars', 'utf8').split(/\r?\n/).find(v => v.startsWith('MONGODB_URI=')).slice(12));
const c = new MongoClient(uri); await c.connect(); const db = c.db('animesparks');
const p = await db.collection('cmsProjects').findOne({ _id: 'animesparks' }, { projection: { automation: 1, 'media.providers': 1, 'quality.minInlineImages': 1 } });
console.log('project', JSON.stringify(p));
for (const j of await db.collection('cmsJobs').find({}).sort({ createdAt: -1 }).limit(10).toArray()) console.log('job', j.type, j.status, 'attempts', j.attempts, 'requires', JSON.stringify(j.requires), 'runAt', j.runAt, 'created', j.createdAt, j.error ? 'ERR ' + j.error.slice(0, 200) : '', j.articleId);
for (const m of await db.collection('cmsArticleMeta').find({ status: { $ne: 'published' } }).sort({ updatedAt: -1 }).limit(6).toArray()) {
  const a = await db.collection('articles').findOne({ sanityId: m.articleId }, { projection: { title: 1, animeName: 1, 'mainImage.asset.r2Key': 1 } });
  console.log('meta', m.status, '|', a?.title?.slice(0, 50), '| anime:', a?.animeName, '| hero:', !!a?.mainImage?.asset?.r2Key, '| issues:', m.issues.map(i => i.code + (i.repairable ? '' : '(manual)')).join(','), m.mediaReview ? '| review: ' + m.mediaReview.reason : '');
}
for (const e of await db.collection('cmsActivity').find({}).sort({ at: -1 }).limit(12).toArray()) console.log('act', e.at.slice(11, 19), e.level, e.type, '|', e.message.slice(0, 160), '|', e.actor);
await c.close();
