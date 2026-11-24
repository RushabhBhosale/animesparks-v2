// Copies a small read-only sample of the live site into an isolated dev database for testing the CMS.
import { readFileSync } from 'node:fs';
import { MongoClient } from 'mongodb';
const uri = JSON.parse(readFileSync('../.dev.vars', 'utf8').split(/\r?\n/).find(v => v.startsWith('MONGODB_URI=')).slice(12));
const c = new MongoClient(uri); await c.connect();
const src = c.db('animesparks'), dst = c.db('animesparks_cms_dev');
if (await dst.collection('articles').estimatedDocumentCount()) { console.log('dev db already seeded'); await c.close(); process.exit(0); }
const strip = { projection: { _id: 0, sourceDocument: 0, sourceUnknownFields: 0, migration: 0 } };
const names = ['Bleach', 'Naruto', 'One Piece', 'Jujutsu Kaisen', 'Demon Slayer'];
const arts = await src.collection('articles').find({ publicationState: 'published', $or: [{ animeName: { $in: names } }, { animeName: /bleach|naruto|one piece/i }] }, strip).limit(60).toArray();
const keys = [...new Set(arts.flatMap(a => [a.mainImage?.asset?.r2Key, ...(a.body || []).filter(b => b._type === 'image').map(b => b.asset?.r2Key)]).filter(Boolean))];
await dst.collection('articles').insertMany(arts);
await dst.collection('authors').insertMany(await src.collection('authors').find({}, strip).toArray());
await dst.collection('categories').insertMany(await src.collection('categories').find({}, strip).toArray());
const assets = await src.collection('assets').find({ r2Key: { $in: keys } }, { projection: { _id: 0, sourceMetadata: 0 } }).toArray();
if (assets.length) await dst.collection('assets').insertMany(assets);
await dst.collection('articles').createIndex({ sanityId: 1 }, { unique: true });
await dst.collection('articles').createIndex({ language: 1, slug: 1 }, { unique: true, partialFilterExpression: { publicationState: 'published', slug: { $type: 'string' } } });
await dst.collection('assets').createIndex({ sha1: 1 }, { unique: true });
await dst.collection('assets').createIndex({ r2Key: 1 }, { unique: true });
console.log({ articles: arts.length, assets: assets.length, byAnime: arts.reduce((m, a) => (m[a.animeName] = (m[a.animeName] || 0) + 1, m), {}) });
await c.close();
