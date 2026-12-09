import type { APIRoute } from 'astro';
import { getBuildData } from '../lib/content/build-data';
import { SITE } from '../lib/content/seo';
import { weeklyAnimeEdition, weeklyAnimePath } from '../lib/editorial/weekly-anime';
import { escapeXml, xmlDate } from '../lib/content/xml';
import { tagIndexability } from '../lib/content/tag-seo';
import { getToolsBuildData } from '../lib/tools/build-data';
import { getToolsExtras } from '../lib/tools/build-extras';
import { LIVE_TOOLS, toolPath } from '../lib/tools/registry';
import { ARC_LANDINGS, MANGA_LANDINGS } from '../lib/tools/landings';
import { EPISODE_PILOT, episodeCountHref } from '../lib/tools/episode-count';
import { hasMoviePage } from '../lib/tools/movies';
import { getRecLandingPages } from '../lib/tools/rec-landings';
import { characterPath, getRegistry, hubPath } from '../lib/characters/registry';
import { familyPath, familySeries } from '../lib/characters/family';

const characterRegistry = getRegistry();
const staticPaths = ['/', '/blogs', '/blogs/es', '/my-anime-list', '/categories', '/trending', '/contact', '/about', '/advertise', '/privacy', '/sitemap'];
export const prerender = true;
export const GET: APIRoute = async () => {
  const [{ sitemapArticles: articles, categories, primaryTags, english: englishCards, spanish: spanishCards }, tools] = await Promise.all([getBuildData(), getToolsBuildData()]);
  const toolExtras = await getToolsExtras(englishCards);
  const cards = [...englishCards, ...spanishCards];
  const tagStatus = tagIndexability(primaryTags, cards);
  const tags = primaryTags.filter(tag => tagStatus.get(tag));
  const english = new Map(articles.filter(article => article.language === 'en').map(article => [article.sanityId, article]));
  const spanish = new Map(articles.filter(article => article.language === 'es').map(article => [article.translationOfSanityId, article]));
  const rows: Array<{ url: string; modified?: string; alternates?: Array<[string, string]> }> = [
    ...staticPaths.map(path => ({ url: `${SITE}${path}` })),
    { url: `${SITE}${weeklyAnimePath}`, modified: xmlDate(weeklyAnimeEdition.date) },
    ...categories.map(category => ({ url: `${SITE}/categories/${category.slug}` })),
    { url: `${SITE}/tools` },
    // A tool still waiting for verified data is noindex and stays out.
    ...LIVE_TOOLS.filter(tool => !tool.awaitingData || (tool.slug === 'anime-arc-explorer' && toolExtras.verifiedArcCount > 0)).map(tool => ({ url: `${SITE}${toolPath(tool)}` })),
    ...toolExtras.filler.filter(view => view.indexable).map(view => ({ url: `${SITE}/tools/anime-filler-checker/${view.slug}`, modified: xmlDate(view.fetchedAt) })),
    ...MANGA_LANDINGS.filter(landing => landing.entries.every(slug => toolExtras.source[slug]?.mapping)).map(landing => ({
      url: `${SITE}/tools/anime-manga-chapter-finder/${landing.slug}`,
      modified: xmlDate(landing.entries.map(slug => toolExtras.source[slug]?.mapping?.verifiedAt || '').sort().at(-1)),
    })),
    ...ARC_LANDINGS.filter(landing => landing.entries.every(slug => toolExtras.source[slug]?.arcs?.arcs.length)).map(landing => ({
      url: `${SITE}/tools/anime-arc-explorer/${landing.slug}`,
      modified: xmlDate(landing.entries.map(slug => toolExtras.source[slug]?.arcs?.verifiedAt || '').sort().at(-1)),
    })),
    ...EPISODE_PILOT.filter(pilot => pilot.standalone).map(pilot => ({ url: `${SITE}${episodeCountHref(pilot)}` })),
    // Every generated franchise page has a crawlable release-order guide.
    ...tools.franchises.filter(franchise => franchise.indexable).map(franchise => ({
      url: `${SITE}/tools/anime-watch-order/${franchise.slug}`,
      modified: xmlDate(franchise.curated.map(order => order.verifiedAt || '').sort().at(-1) || franchise.fetchedAt),
    })),
    ...(await getRecLandingPages(englishCards)).map(({ landing }) => ({ url: `${SITE}/tools/anime-recommendations/${landing.slug}` })),
    ...tools.franchises.filter(hasMoviePage).map(franchise => ({ url: `${SITE}/tools/anime-watch-order/${franchise.slug}/movies`, modified: xmlDate(franchise.fetchedAt) })),
    { url: `${SITE}/characters`, modified: xmlDate(characterRegistry.profiles.map(item => item.meta.verifiedAt).sort().at(-1)) },
    ...characterRegistry.hubs.map(series => ({ url: `${SITE}${hubPath(series.slug)}`, ...(series.verifiedAt ? { modified: xmlDate(series.verifiedAt) } : {}) })),
    { url: `${SITE}/family-trees` },
    ...familySeries().flatMap(series => [familyPath(series.slug)].map(path => ({ url: `${SITE}${path}`, ...(series.verifiedAt ? { modified: xmlDate(series.verifiedAt) } : {}) }))),
    ...characterRegistry.profiles.map(profile => ({ url: `${SITE}${characterPath(profile.slug)}`, modified: xmlDate(profile.meta.verifiedAt) })),
    ...tags.map(tag => ({ url: `${SITE}/tags/${encodeURIComponent(tag)}` })),
    ...articles.map(article => {
      const url = `${SITE}${article.language === 'es' ? '/es' : ''}/blog/${article.slug}`;
      const peer = article.language === 'en' ? spanish.get(article.sanityId) : english.get(article.translationOfSanityId || '');
      const en = article.language === 'en' ? url : peer && `${SITE}/blog/${peer.slug}`;
      const es = article.language === 'es' ? url : peer && `${SITE}/es/blog/${peer.slug}`;
      const alternates: Array<[string, string]> = [];
      if (en) alternates.push(['en', en]);
      if (es) alternates.push(['es', es]);
      alternates.push(['x-default', en || url]);
      return { url, modified: xmlDate(article.updatedAt || article.sourceUpdatedAt || article.publishedAt), alternates };
    }),
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${rows.map(row => `  <url>\n    <loc>${escapeXml(row.url)}</loc>${row.modified ? `\n    <lastmod>${row.modified}</lastmod>` : ''}${row.alternates?.length ? `\n${row.alternates.map(([lang, href]) => `    <xhtml:link rel="alternate" hreflang="${lang}" href="${escapeXml(href)}" />`).join('\n')}` : ''}\n  </url>`).join('\n')}\n</urlset>\n`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'X-Robots-Tag': 'noindex, nofollow' } });
};
