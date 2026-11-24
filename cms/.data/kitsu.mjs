for (const s of process.argv.slice(2)) {
  const r = await fetch(`https://kitsu.io/api/edge/anime?filter[text]=${encodeURIComponent(s)}&page[limit]=3&fields[anime]=slug,canonicalTitle,titles,abbreviatedTitles,youtubeVideoId,coverImage,posterImage`, { headers: { Accept: 'application/vnd.api+json', 'User-Agent': 'cms-media-fetcher/1.0' }, signal: AbortSignal.timeout(15000) }).catch(e => ({ ok: false, status: e.message }));
  if (!r.ok) { console.log(s, 'FAILED', r.status); continue; }
  const j = await r.json();
  for (const d of j.data.slice(0, 2)) { const a = d.attributes; console.log(s, '->', a.canonicalTitle, '| titles:', JSON.stringify(a.titles), '| yt:', a.youtubeVideoId, '| cover:', a.coverImage?.original?.slice(0, 70), '| poster:', a.posterImage?.original?.slice(0, 60), '| slug:', a.slug); }
}
