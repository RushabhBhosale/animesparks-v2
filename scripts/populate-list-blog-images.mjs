// Script to add/replace extremely relevant in-content images for each list item
// in anime and character ranking/recommendation list blogs.
//
// Usage:
//   node scripts/populate-list-blog-images.mjs [--dry-run] [--slug=article-slug]

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { MongoClient } from 'mongodb';
import sharp from 'sharp';
import crypto from 'crypto';

const isDryRun = process.argv.includes('--dry-run');
const specificSlug = process.argv.find(a => a.startsWith('--slug='))?.split('=')[1];

const CF_ACCOUNT_ID = '352be14b4b65301a4972f7fe255939ab';
const CF_BUCKET = 'animesparks-staging';
const CF_BASE_URL = 'https://images.animesparks.blog';

function getWranglerToken() {
  const tomlPath = '/Users/mac/Library/Preferences/.wrangler/config/default.toml';
  const toml = readFileSync(tomlPath, 'utf8');
  const match = toml.match(/oauth_token\s*=\s*\"([^\"]+)\"/);
  if (!match) throw new Error('Wrangler oauth_token not found in default.toml');
  return match[1];
}

function getMongoUri() {
  if (process.env.MONGODB_URI) return process.env.MONGODB_URI;
  try {
    const line = readFileSync('.dev.vars', 'utf8').split(/\r?\n/).find(v => v.startsWith('MONGODB_URI='));
    if (line) return JSON.parse(line.slice('MONGODB_URI='.length));
  } catch { /* ignore */ }
  throw new Error('MONGODB_URI is required.');
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

// Persistent local cache of item images
const CACHE_FILE = 'scripts/.list-item-image-cache.json';
let itemImageCache = {};
if (existsSync(CACHE_FILE)) {
  try { itemImageCache = JSON.parse(readFileSync(CACHE_FILE, 'utf8')); } catch { itemImageCache = {}; }
}
function saveCache() {
  writeFileSync(CACHE_FILE, JSON.stringify(itemImageCache, null, 2));
}

function normalizeTitle(t) {
  return (t || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[ōóòôö]/gi, 'o')
    .replace(/[ūúùûü]/gi, 'u')
    .replace(/[ēéèêë]/gi, 'e')
    .replace(/[āáàâä]/gi, 'a')
    .replace(/[īíìîï]/gi, 'i')
    .trim();
}

async function uploadBufferToR2(inputBuffer, slugContext, token) {
  const optimized = await sharp(inputBuffer)
    .resize({ width: 1200, withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();

  const meta = await sharp(optimized).metadata();
  const width = meta.width;
  const height = meta.height;
  const key = `uploads/${Date.now()}-${crypto.randomUUID().slice(0, 8)}-${slugContext.slice(0, 30)}-${width}x${height}.webp`;

  if (isDryRun) {
    return { r2Key: key, publicUrl: `${CF_BASE_URL}/${key}`, width, height };
  }

  let currentToken = token;
  let uploadRes = await fetch(`https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT_ID}/r2/buckets/${CF_BUCKET}/objects/${key}`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${currentToken}`,
      'Content-Type': 'image/webp'
    },
    body: optimized
  });

  if (uploadRes.status === 401) {
    try {
      const { execSync } = await import('node:child_process');
      execSync('npx wrangler whoami', { stdio: 'ignore' });
      currentToken = getWranglerToken();
      uploadRes = await fetch(`https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT_ID}/r2/buckets/${CF_BUCKET}/objects/${key}`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${currentToken}`,
          'Content-Type': 'image/webp'
        },
        body: optimized
      });
    } catch { /* ignore */ }
  }

  if (!uploadRes.ok) {
    const errText = await uploadRes.text();
    throw new Error(`R2 upload failed (${uploadRes.status}): ${errText}`);
  }

  return { r2Key: key, publicUrl: `${CF_BASE_URL}/${key}`, width, height };
}

async function fetchAniListCharacter(charName) {
  const query = `
    query ($name: String) {
      Character (search: $name) {
        id
        name { full native }
        image { large }
      }
    }
  `;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch('https://graphql.anilist.co', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'AnimeSparks/2.0' },
        body: JSON.stringify({ query, variables: { name: charName } })
      });
      if (res.status === 429) {
        const wait = parseInt(res.headers.get('retry-after') || '10', 10);
        console.warn(`[AniList 429] Waiting ${wait}s...`);
        await sleep(wait * 1000);
        continue;
      }
      const data = await res.json();
      return data.data?.Character?.image?.large || null;
    } catch {
      await sleep(1000);
    }
  }
  return null;
}

async function fetchAniListMedia(animeTitle) {
  const query = `
    query ($title: String) {
      Media (search: $title, type: ANIME, sort: POPULARITY_DESC) {
        id
        title { english romaji }
        bannerImage
        coverImage { extraLarge large }
      }
    }
  `;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch('https://graphql.anilist.co', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'AnimeSparks/2.0' },
        body: JSON.stringify({ query, variables: { title: animeTitle } })
      });
      if (res.status === 429) {
        const wait = parseInt(res.headers.get('retry-after') || '10', 10);
        console.warn(`[AniList 429] Waiting ${wait}s...`);
        await sleep(wait * 1000);
        continue;
      }
      const data = await res.json();
      const media = data.data?.Media;
      return media?.bannerImage || media?.coverImage?.extraLarge || media?.coverImage?.large || null;
    } catch {
      await sleep(1000);
    }
  }
  return null;
}

async function fetchFandomImage(subdomain, title) {
  try {
    const url = `https://${subdomain}.fandom.com/api.php?action=query&titles=${encodeURIComponent(title)}&prop=pageimages&format=json&pithumbsize=1000`;
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 AnimeSparks/2.0' } });
    if (!res.ok) return null;
    const data = await res.json();
    const pages = data.query?.pages;
    const first = pages ? Object.values(pages)[0] : null;
    return first?.thumbnail?.source || null;
  } catch {
    return null;
  }
}

// Resolver for an item
async function resolveImageForItem(parsed, token) {
  const cacheKey = `${parsed.type}:${parsed.query}:${parsed.anime || ''}`;
  if (itemImageCache[cacheKey]) {
    return itemImageCache[cacheKey];
  }

  let imageUrl = null;

  // 1. If fandom
  if (parsed.type === 'fandom' && parsed.wiki) {
    imageUrl = await fetchFandomImage(parsed.wiki, parsed.query);
  }

  // 2. If character
  if (!imageUrl && parsed.type === 'character') {
    imageUrl = await fetchAniListCharacter(parsed.query);
    if (!imageUrl && parsed.query.includes(' ')) {
      const parts = parsed.query.split(' ');
      imageUrl = await fetchAniListCharacter(parts[parts.length - 1]) || await fetchAniListCharacter(parts[0]);
    }
  }

  // 3. If fight
  if (!imageUrl && parsed.type === 'fight') {
    if (parsed.anime) {
      imageUrl = await fetchAniListMedia(parsed.anime);
    }
    if (!imageUrl) {
      const fighter = parsed.query.split(/\s+vs\.?\s+/i)[0].trim();
      imageUrl = await fetchAniListCharacter(fighter);
    }
  }

  // 4. If anime or character fallback
  if (!imageUrl && (parsed.type === 'anime' || parsed.anime)) {
    const targetTitle = parsed.type === 'anime' ? parsed.query : parsed.anime;
    imageUrl = await fetchAniListMedia(targetTitle);
  }

  if (!imageUrl) {
    console.warn(`  Could not find image for ${JSON.stringify(parsed)}`);
    return null;
  }

  // Download and upload to R2
  const res = await fetch(imageUrl, { headers: { 'User-Agent': 'Mozilla/5.0 AnimeSparks/2.0' } });
  if (!res.ok) {
    console.warn(`  Failed to download image ${imageUrl}: ${res.status}`);
    return null;
  }
  const buf = Buffer.from(await res.arrayBuffer());
  const uploaded = await uploadBufferToR2(buf, parsed.query.toLowerCase().replace(/[^a-z0-9]+/g, '-'), token);

  itemImageCache[cacheKey] = uploaded;
  saveCache();
  return uploaded;
}

function parseItem(headingText, articleSlug) {
  let clean = headingText.replace(/^(?:#?\d+[\.\s\—\–\:]+|\d+\s+)/, '').trim();

  // Special article rules
  if (articleSlug === 'demon-slayer-hashira-explained-all-nine-pillars-breathing-styles') {
    const name = clean.split(/[\:\—\–\,\-]/)[0].trim();
    return { type: 'character', query: name, anime: 'Demon Slayer: Kimetsu no Yaiba', display: clean };
  }
  if (articleSlug === 'black-clover-magic-knight-captains-ranked-strongest') {
    const name = clean.split(/[\:\—\–\,\-]/)[0].trim();
    return { type: 'character', query: name, anime: 'Black Clover', display: clean };
  }
  if (articleSlug === 'bleach-bankai-explained-strongest-bankai-ranked') {
    const name = clean.split(/[\:\—\–\,\-]/)[0].trim();
    return { type: 'character', query: name, anime: 'Bleach', display: clean };
  }
  if (articleSlug === 'chainsaw-man-four-horsemen-explained') {
    const name = clean.split(/[\:\—\–\,\-]/)[0].trim();
    return { type: 'character', query: name, anime: 'Chainsaw Man', display: clean };
  }
  if (articleSlug === 'jujutsu-kaisen-ten-shadows-technique-shikigami-mahoraga-explained') {
    const shikigami = clean.split(/[\:\—\–\,\-]/)[0].trim();
    return { type: 'fandom', wiki: 'jujutsu-kaisen', query: shikigami, anime: 'Jujutsu Kaisen', display: clean };
  }
  if (articleSlug === 'nine-titans-attack-on-titan-powers-inheritors-explained') {
    const titan = clean.split(/[\:\—\–\,\-]/)[0].trim();
    return { type: 'fandom', wiki: 'shingekinokyojin', query: titan, anime: 'Attack on Titan', display: clean };
  }
  if (articleSlug === 'mushoku-tensei-seven-great-powers-explained-ranked') {
    const parts = clean.split(/\s+[—–]\s+/);
    return { type: 'character', query: parts.length > 1 ? parts[1].trim() : parts[0].trim(), anime: 'Mushoku Tensei', display: clean };
  }

  // Fights: 'Gojo Satoru vs Ryomen Sukuna — Jujutsu Kaisen'
  if (clean.includes(' vs ') || clean.includes(' vs. ')) {
    const dash = clean.split(/\s+[—–]\s+/);
    const combatants = dash[0].trim();
    const anime = dash.length > 1 ? dash[1].trim() : '';
    return { type: 'fight', query: combatants, anime, display: clean };
  }

  // Character — Anime pattern: '15. Olivier Mira Armstrong — Fullmetal Alchemist: Brotherhood'
  const dashParts = clean.split(/\s+[—–]\s+/);
  if (dashParts.length >= 2) {
    const charName = normalizeTitle(dashParts[0]);
    const animeName = dashParts[1].trim();
    return { type: 'character', query: charName, anime: animeName, display: clean };
  }

  // Colon pattern: 'Monster: the moral cost of saving a life'
  const colonParts = clean.split(/:\s+/);
  if (colonParts.length >= 2 && !colonParts[0].includes('(')) {
    return { type: 'anime', query: colonParts[0].trim(), anime: colonParts[0].trim(), display: clean };
  }

  // Plain title with optional year: 'Steins;Gate (2011)'
  const animeTitle = clean.replace(/\s*\(\d{4}\)/, '').trim();
  return { type: 'anime', query: animeTitle, anime: animeTitle, display: clean };
}

const TARGET_LIST_SLUGS = [
  'hottest-anime-girls-ranked-iconic-adult-women',
  'best-female-anime-characters-ranked-writing-impact',
  'most-beautiful-female-anime-character-designs-ranked',
  'best-anime-waifus-ranked-adult-characters-personality',
  'top-10-isekai-anime-ranked-2026-or-best-fantasy-anime-to-watch',
  'top-10-most-popular-anime-of-all-time-ranked-by-fans-in-2026',
  'best-anime-fights-of-all-time-2026-edition-or-top-10-battles-ranked',
  'top-10-mejores-peleas-de-anime-de-todos-los-tiempos-2026',
  'strongest-anime-swordsmen-of-all-time-ranked-2026-edition',
  'best-anime-like-re-zero-with-time-loop-concepts-that-actually-hit-hard',
  'best-anime-like-solo-leveling-to-watch-next',
  'best-romance-anime-with-happy-endings',
  'best-found-family-anime-ranked',
  'best-yuri-anime-romance-drama-recommendations',
  'best-psychological-drama-anime-character-stories',
  'funniest-romance-anime-ranked',
  'best-anime-unreliable-narrators-perspective-tricks',
  'realistic-sports-anime-training-accuracy-ranked',
  'anime-that-teach-real-science-fact-checked',
  'best-mystery-anime-with-clues-you-can-solve',
  'best-anime-about-working-adults-and-jobs',
  'demon-slayer-hashira-explained-all-nine-pillars-breathing-styles',
  'nine-titans-attack-on-titan-powers-inheritors-explained',
  'bleach-bankai-explained-strongest-bankai-ranked',
  'black-clover-magic-knight-captains-ranked-strongest',
  'chainsaw-man-four-horsemen-explained',
  'mushoku-tensei-seven-great-powers-explained-ranked',
  'jujutsu-kaisen-ten-shadows-technique-shikigami-mahoraga-explained',
];

async function main() {
  const token = getWranglerToken();
  const uri = getMongoUri();
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 20000 });
  await client.connect();
  const db = client.db('animesparks');

  const slugsToProcess = specificSlug ? [specificSlug] : TARGET_LIST_SLUGS;
  console.log(`Processing ${slugsToProcess.length} list article(s)...`);

  for (let sIdx = 0; sIdx < slugsToProcess.length; sIdx++) {
    const slug = slugsToProcess[sIdx];
    const article = await db.collection('articles').findOne({ slug });
    if (!article) {
      console.warn(`Article not found: ${slug}`);
      continue;
    }

    console.log(`\n[${sIdx + 1}/${slugsToProcess.length}] "${article.title}" (${slug})`);

    const newBody = [];
    let itemsUpdated = 0;

    for (let bIdx = 0; bIdx < (article.body || []).length; bIdx++) {
      const block = article.body[bIdx];
      newBody.push(block);

      const isHeading = ['h2', 'h3'].includes(block.style);
      const headingText = isHeading ? (block.children || []).map(c => c.text).join('').trim() : '';
      const isListItem = isHeading && /^(?:#?\d+[\.\s\—\–\:]+|\d+\s)/.test(headingText);

      if (isListItem) {
        const parsed = parseItem(headingText, slug);
        console.log(`  Item: "${headingText}" -> resolved to ${parsed.type}: "${parsed.query}"`);

        // Check if next block is an existing image
        let nextBlock = bIdx + 1 < article.body.length ? article.body[bIdx + 1] : null;
        let hasImageNext = nextBlock && nextBlock._type === 'image';

        // Fetch / resolve the authentic image for this exact item
        const uploaded = await resolveImageForItem(parsed, token);

        if (uploaded) {
          itemsUpdated++;
          const imageBlock = {
            _type: 'image',
            _key: `incontent_${crypto.randomUUID().slice(0, 9)}`,
            alt: `${parsed.display}`,
            caption: '',
            asset: {
              r2Key: uploaded.r2Key,
              publicUrl: uploaded.publicUrl
            }
          };

          if (hasImageNext) {
            // Replace the existing image block
            newBody.push(imageBlock);
            bIdx++; // skip existing image block since replaced
          } else {
            // Insert new image block right after heading
            newBody.push(imageBlock);
          }
        }
        await sleep(150);
      }
    }

    if (!isDryRun) {
      await db.collection('articles').updateOne(
        { _id: article._id },
        { $set: { body: newBody } }
      );
      console.log(`  Saved article ${slug} with ${itemsUpdated} item images!`);
    } else {
      console.log(`  [DRY-RUN] Would save article ${slug} with ${itemsUpdated} item images!`);
    }
  }

  await client.close();
  console.log('\nAll list blogs processed successfully!');
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
