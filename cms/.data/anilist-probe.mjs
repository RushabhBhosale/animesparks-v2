const q = `query($s:String){Page(perPage:3){media(search:$s,type:ANIME,sort:SEARCH_MATCH){id title{english romaji} bannerImage coverImage{extraLarge} trailer{id site thumbnail} streamingEpisodes{title thumbnail url site}}}}`;
for (const s of process.argv.slice(2)) {
  const r = await fetch('https://graphql.anilist.co', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query: q, variables: { s } }) });
  const m = (await r.json()).data?.Page?.media?.[0];
  if (!m) { console.log(s, '-> no match', r.status); continue; }
  console.log(`\n${s} -> ${m.title.english || m.title.romaji} (#${m.id}) banner=${!!m.bannerImage} trailer=${JSON.stringify(m.trailer)} episodes=${m.streamingEpisodes.length}`);
  for (const e of [m.streamingEpisodes[0], m.streamingEpisodes.at(-1)].filter(Boolean)) console.log('  ep:', e.title, '|', e.site, '|', e.thumbnail);
  if (m.trailer?.site === 'youtube') for (const f of ['maxresdefault', 'hq720', 'sddefault']) { const h = await fetch(`https://i.ytimg.com/vi/${m.trailer.id}/${f}.jpg`, { method: 'HEAD' }); console.log(`  yt ${f}: ${h.status} ${h.headers.get('content-length')}B`); }
  await new Promise(r => setTimeout(r, 800));
}
