import sharp from 'sharp';
const size = async url => { const r = await fetch(url, { headers: { 'User-Agent': 'cms-media-fetcher/1.0' } }); if (!r.ok) return `HTTP ${r.status}`; const b = Buffer.from(await r.arrayBuffer()); const m = await sharp(b).metadata(); return `${m.width}x${m.height} ${m.format} ${Math.round(b.length / 1024)}KB`; };
for (const id of ['z_aHrTag3Ig', '0c4IoCA5fY0', 'RIyb52EMx8c']) for (const f of ['maxresdefault', 'maxres1', 'maxres2', 'maxres3', 'hq720']) console.log(id, f, await size(`https://i.ytimg.com/vi/${id}/${f}.jpg`));
console.log('crunchyroll bleach ep1', await size('https://img1.ak.crunchyroll.com/i/spire3-tmb/3873f2dbcef91cf5919ec90176d4f7611279747858_full.jpg'));
console.log('crunchyroll frieren ep1', await size('https://img1.ak.crunchyroll.com/i/spire1-tmb/0a540e01e5d00a998a241d1ea23181ad1695991424_full.jpg'));
