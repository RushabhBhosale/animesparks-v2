import { readFileSync } from 'node:fs';
import { MongoClient } from 'mongodb';
const uri = JSON.parse(readFileSync('../.dev.vars', 'utf8').split(/\r?\n/).find(v => v.startsWith('MONGODB_URI=')).slice(12));
const c = new MongoClient(uri); await c.connect(); const db = c.db('animesparks');
const t = await db.collection('toolAnime').findOne({ title: /jujutsu kaisen/i });
const short = o => JSON.stringify(o, (k, v) => typeof v === 'string' && v.length > 90 ? v.slice(0, 90) + '…' : Array.isArray(v) && v.length > 3 ? v.slice(0, 3) : v);
console.log('toolAnime keys:', Object.keys(t || {}).join(', '));
console.log(short({ images: t?.images, externalIds: t?.externalIds, trailer: t?.trailer, provenance: t?.provenance }));
console.log('devils crest in toolAnime:', short(await db.collection('toolAnime').findOne({ $or: [{ title: /devils.? crest/i }, { titleEnglish: /devils.? crest/i }, { synonyms: /devils.? crest/i }] }, { projection: { title: 1, images: 1, externalIds: 1, trailer: 1 } })));
await c.close();
for (const [name, url] of [['jikan', "https://api.jikan.moe/v4/anime?q=Devils%27%20Crest&limit=2"], ['kitsu', "https://kitsu.io/api/edge/anime?filter[text]=Devils%27%20Crest&page[limit]=2"]]) {
  const r = await fetch(url, { headers: { Accept: 'application/vnd.api+json, application/json', 'User-Agent': 'cms-media-fetcher/1.0' } });
  const j = await r.json().catch(() => ({}));
  const rows = (j.data || []).map(d => d.attributes ? { title: d.attributes.canonicalTitle, yt: d.attributes.youtubeVideoId, cover: d.attributes.coverImage?.original, poster: d.attributes.posterImage?.original } : { title: d.title, en: d.title_english, yt: d.trailer?.youtube_id, embed: d.trailer?.embed_url, img: d.images?.jpg?.large_image_url, trailerImg: d.trailer?.images?.maximum_image_url });
  console.log(name, r.status, short(rows));
}
