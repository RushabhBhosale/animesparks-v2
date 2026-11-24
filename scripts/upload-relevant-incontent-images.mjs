// Comprehensive script to replace all borrowed/irrelevant in-content images
// with authentic, topic-accurate anime images uploaded directly to Cloudflare R2.
//
// Usage:
//   node scripts/upload-relevant-incontent-images.mjs [--dry-run] [--limit=N]

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { MongoClient } from 'mongodb';
import sharp from 'sharp';
import crypto from 'crypto';

const isDryRun = process.argv.includes('--dry-run');
const limitArg = process.argv.find(a => a.startsWith('--limit='));
const limit = limitArg ? parseInt(limitArg.split('=')[1], 10) : Infinity;

// Cloudflare credentials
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

// Persistent local cache of franchise banners and processed images
const CACHE_FILE = 'scripts/.image-franchise-cache.json';
let franchiseCache = {};
if (existsSync(CACHE_FILE)) {
  try { franchiseCache = JSON.parse(readFileSync(CACHE_FILE, 'utf8')); } catch { franchiseCache = {}; }
}
function saveCache() {
  writeFileSync(CACHE_FILE, JSON.stringify(franchiseCache, null, 2));
}

// Map of complex franchise names to clean AniList search queries
const ANIME_QUERY_MAP = {
  'Fire Force / Soul Eater': 'Fire Force',
  'BanG Dream! MyGO!!!!! // Ave Mujica': 'BanG Dream! It\'s MyGO!!!!!',
  'Death Note / Takeshi Obata': 'Death Note',
  'Kuromi / Sanrio': 'Onegai My Melody',
  'Hello Kitty / Sanrio': 'Hello Kitty',
  'Blue Lock / Aoashi': 'Blue Lock',
  'Dragon Ball Super: Beerus': 'Dragon Ball Super',
  'Code Geass: Star Chaser Aspal': 'Code Geass',
  'Code Geass: Lelouch of the Rebellion': 'Code Geass',
  'Bleach: Thousand-Year Blood War': 'Bleach: Thousand-Year Blood War',
  'Naruto / Boruto': 'Naruto',
  'MAPPA / Anime Industry': 'Chainsaw Man',
  'Anime Scheduling': 'Oshi no Ko',
  'Anime Industry': 'Shirobako',
  'Anime Canon and Filler': 'One Piece',
  'Japanese Anime Industry': 'Keep Your Hands Off Eizouken!',
  'Anime Recap Movies': 'Attack on Titan',
  'Fall 2026 Anime': 'Chainsaw Man',
  'Suikoden: The Anime': 'Gensou Suikoden',
  'Disney Twisted-Wonderland: The Animation': 'Disney Twisted-Wonderland',
  'Welcome to Demon School! Iruma-kun: IruMafia Edition': 'Mairimashita! Iruma-kun',
  'The Reincarnated Elf Left on a Journey to Master His Magic and With His Extra Lifespan Became a Living Legend': 'Sousou no Frieren',
  'Los diarios de la boticaria': 'Kusuriya no Hitorigoto',
};

// Map of slug to specific anime query for compilation or unmapped articles
const SLUG_QUERY_MAP = {
  'que-significa-d-one-piece-voluntad-de-d': 'One Piece',
  'jojo-s-bizarre-adventure-steel-ball-run-everything-we-know-so-far': 'JoJo\'s Bizarre Adventure',
  'solo-leveling-guerra-27-anos-jinwoo': 'Solo Leveling',
  'best-anime-like-re-zero-with-time-loop-concepts-that-actually-hit-hard': 'Re:Zero',
  'best-anime-fights-of-all-time-2026-edition-or-top-10-battles-ranked': 'Jujutsu Kaisen',
  'how-neon-genesis-evangelion-uses-mecha-to-explore-depression-and-identity': 'Neon Genesis Evangelion',
  'top-10-mejores-peleas-de-anime-de-todos-los-tiempos-2026': 'Jujutsu Kaisen',
  'mundo-transparente-demon-slayer-tanjiro': 'Demon Slayer',
  'magia-frieren-mana-hechizos-visualizacion': 'Sousou no Frieren',
  'why-monster-anime-feels-more-terrifying-than-any-horror-anime': 'Monster',
  'summer-time-rendering-is-the-best-thriller-anime-most-fans-missed': 'Summer Time Rendering',
  'mindhunter-feels-incomplete-because-real-evil-is': 'Death Note',
  'why-91-days-is-one-of-the-best-mafia-anime-ever': '91 Days',
  'strongest-anime-swordsmen-of-all-time-ranked-2026-edition': 'Bleach',
  'jujutsu-kaisen-vs-demon-slayer-animation-story-and-power-system-compared': 'Jujutsu Kaisen',
  'is-jack-of-all-trades-party-of-none-worth-watching': 'Jack-of-all-Trades, Party of None',
  'yona-of-the-dawn-season-2-release-date-story-and-news-2026-update': 'Akatsuki no Yona',
  'best-female-anime-characters-ranked-writing-impact': 'Sousou no Frieren',
  'hottest-anime-girls-ranked-iconic-adult-women': 'Spy x Family',
  'most-beautiful-female-anime-character-designs-ranked': 'Violet Evergarden',
  'best-anime-waifus-ranked-adult-characters-personality': 'Spy x Family',
  'best-found-family-anime-ranked': 'Spy x Family',
  'best-anime-unreliable-narrators-perspective-tricks': 'Perfect Blue',
  'realistic-sports-anime-training-accuracy-ranked': 'Haikyu!!',
  'anime-that-teach-real-science-fact-checked': 'Dr. STONE',
  'best-mystery-anime-with-clues-you-can-solve': 'Hyouka',
  'best-anime-about-working-adults-and-jobs': 'Shirobako',
  'crunchyroll-fall-2026-anime-lineup-release-dates': 'Kusuriya no Hitorigoto',
  'crunchyroll-nycc-2026-anime-lineup-schedule': 'Black Clover',
  'best-romance-anime-with-happy-endings': 'Horimiya',
  'best-yuri-anime-romance-drama-recommendations': 'Bloom Into You',
  'best-psychological-drama-anime-character-stories': 'Monster',
  'funniest-romance-anime-ranked': 'Kaguya-sama: Love Is War',
  'laid-back-camp-season-4-april-2027-trailer-new-characters': 'Laid-Back Camp',
  'oshi-no-ko-ojos-estrellas-significado-blancas-negras': 'Oshi no Ko',
  'por-que-gojo-usa-venda-ojos-seis-ojos': 'Jujutsu Kaisen',
  'armas-ancestrales-one-piece-pluton-poseidon-uranus': 'One Piece',
  'por-que-nezuko-resiste-sol-demon-slayer': 'Demon Slayer',
  'por-que-gon-se-transforma-adulto-hunter-x-hunter-pacto-nen': 'Hunter x Hunter',
  'maomao-jinshi-terminan-juntos-relacion': 'Kusuriya no Hitorigoto',
  'por-que-itachi-mato-clan-uchiha-naruto-verdad': 'Naruto',
  'como-funciona-death-note-reglas-ojos-shinigami': 'Death Note',
  'como-funciona-retorno-por-muerte-subaru-re-zero': 'Re:Zero',
};

// AniList franchise query
async function fetchAniListMedia(searchTitle) {
  if (franchiseCache[searchTitle]) return franchiseCache[searchTitle];

  const query = `
    query ($search: String) {
      Page (page: 1, perPage: 15) {
        media (search: $search, type: ANIME, sort: POPULARITY_DESC) {
          id
          title { english romaji native }
          bannerImage
          coverImage { extraLarge large }
          format
        }
      }
    }
  `;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch('https://graphql.anilist.co', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'AnimeSparks/2.0' },
        body: JSON.stringify({ query, variables: { search: searchTitle } })
      });
      if (res.status === 429) {
        const retryAfter = parseInt(res.headers.get('retry-after') || '10', 10);
        console.warn(`[AniList 429] Waiting ${retryAfter}s...`);
        await sleep(retryAfter * 1000);
        continue;
      }
      const data = await res.json();
      const list = (data.data?.Page?.media || [])
        .filter(m => m.bannerImage || m.coverImage?.extraLarge)
        .map(m => ({
          title: m.title.english || m.title.romaji,
          banner: m.bannerImage,
          cover: m.coverImage?.extraLarge || m.coverImage?.large
        }));
      franchiseCache[searchTitle] = list;
      saveCache();
      return list;
    } catch (err) {
      console.warn(`[AniList error] ${err.message}, retrying...`);
      await sleep(1500);
    }
  }
  return [];
}

// Download image, optimize with sharp, upload to Cloudflare R2
async function uploadImageToR2(imageUrl, slugContext, token) {
  const res = await fetch(imageUrl, { headers: { 'User-Agent': 'Mozilla/5.0 AnimeSparks/2.0' } });
  if (!res.ok) throw new Error(`Failed to fetch image ${imageUrl}: ${res.status}`);
  const inputBuffer = Buffer.from(await res.arrayBuffer());

  // Optimize with sharp
  const optimized = await sharp(inputBuffer)
    .resize({ width: 1200, withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();

  const meta = await sharp(optimized).metadata();
  const width = meta.width;
  const height = meta.height;

  const key = `uploads/${Date.now()}-${crypto.randomUUID().slice(0, 8)}-${slugContext.slice(0, 30)}-${width}x${height}.webp`;

  if (isDryRun) {
    console.log(`[DRY-RUN] Upload ${key} (${width}x${height}, ${optimized.length} bytes)`);
    return { r2Key: key, publicUrl: `${CF_BASE_URL}/${key}`, width, height };
  }

  const uploadRes = await fetch(`https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT_ID}/r2/buckets/${CF_BUCKET}/objects/${key}`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'image/webp'
    },
    body: optimized
  });

  if (!uploadRes.ok) {
    const errText = await uploadRes.text();
    throw new Error(`R2 upload failed (${uploadRes.status}): ${errText}`);
  }

  return { r2Key: key, publicUrl: `${CF_BASE_URL}/${key}`, width, height };
}

// Sibling map for Spanish articles
const SPANISH_EN_SIBLINGS = {
  'que-significa-d-one-piece-voluntad-de-d': 'one-piece-will-of-d-meaning-explained',
  'solo-leveling-guerra-27-anos-jinwoo': 'solo-leveling-27-year-war-jinwoo-dimensional-gap-explained',
  'top-10-mejores-peleas-de-anime-de-todos-los-tiempos-2026': 'best-anime-fights-of-all-time-2026-edition-or-top-10-battles-ranked',
  'mundo-transparente-demon-slayer-tanjiro': 'demon-slayer-transparent-world-explained-tanjiro',
  'magia-frieren-mana-hechizos-visualizacion': 'frieren-magic-system-mana-spells-visualization-explained',
  'continente-oscuro-hunter-x-hunter-cinco-calamidades': 'hunter-x-hunter-dark-continent-explained',
  'oshi-no-ko-ojos-estrellas-significado-blancas-negras': 'oshi-no-ko-season-3-release-date-and-crunchyroll-schedule-for-2026',
  'por-que-gojo-usa-venda-ojos-seis-ojos': 'why-does-gojo-wear-a-blindfold-six-eyes-limitless-explained',
  'armas-ancestrales-one-piece-pluton-poseidon-uranus': 'one-piece-ancient-weapons-pluton-poseidon-uranus-explained',
  'por-que-nezuko-resiste-sol-demon-slayer': 'why-can-nezuko-walk-in-the-sun-demon-slayer-explained',
  'por-que-gon-se-transforma-adulto-hunter-x-hunter-pacto-nen': 'why-did-gon-turn-into-an-adult-hunter-x-hunter-nen-vow-explained',
  'maomao-jinshi-terminan-juntos-relacion': 'maomao-jinshi-relationship-apothecary-diaries-explained',
  'por-que-itachi-mato-clan-uchiha-naruto-verdad': 'why-did-itachi-kill-the-uchiha-clan-naruto-truth-explained',
  'como-funciona-death-note-reglas-ojos-shinigami': 'how-does-the-death-note-work-rules-shinigami-eyes-explained',
  'como-funciona-retorno-por-muerte-subaru-re-zero': 'how-does-subaru-return-by-death-work-re-zero-rules-penalties-explained',
};

async function main() {
  const token = getWranglerToken();
  const uri = getMongoUri();
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 20000 });
  await client.connect();
  const db = client.db('animesparks');

  const articles = await db.collection('articles').find({}).toArray();
  console.log(`Loaded ${articles.length} total articles.`);

  // Identify target articles: those with incontent_ keys or no in-content image
  const targetArticles = articles.filter(a => 
    (a.body || []).some(b => b._key && b._key.startsWith('incontent_')) ||
    !(a.body || []).some(b => b._type === 'image')
  );

  console.log(`Found ${targetArticles.length} target articles needing relevant in-content images.`);

  // Split English and Spanish
  const enTargets = targetArticles.filter(a => a.language !== 'es');
  const esTargets = targetArticles.filter(a => a.language === 'es');
  console.log(`English targets: ${enTargets.length}, Spanish targets: ${esTargets.length}`);

  // Track franchise usage index to rotate images within the same franchise
  const franchiseUsageIndex = new Map();

  // Store uploaded image assets by English slug so Spanish pairs can reuse them
  const uploadedImageMap = new Map();

  // Limit for testing
  const toProcessEn = enTargets.slice(0, limit);
  console.log(`Processing ${toProcessEn.length} English articles...`);

  let countProcessed = 0;
  for (const article of toProcessEn) {
    countProcessed++;
    const slug = article.slug;
    const title = article.title;
    let animeName = article.animeName;

    // Determine query
    let query = SLUG_QUERY_MAP[slug];
    if (!query) {
      if (ANIME_QUERY_MAP[animeName]) query = ANIME_QUERY_MAP[animeName];
      else if (animeName && animeName !== 'Multiple Anime') query = animeName;
      else if (article.tags && article.tags.length > 0) query = article.tags[0];
      else query = title.split(':')[0].trim();
    }

    console.log(`\n[${countProcessed}/${toProcessEn.length}] Article: "${title}" (anime: ${animeName || 'N/A'}, query: "${query}")`);

    // Fetch franchise media from AniList
    const mediaList = await fetchAniListMedia(query);
    if (!mediaList || mediaList.length === 0) {
      console.warn(`  Warning: No AniList media found for "${query}". Trying title fragment...`);
      const fallbackQuery = query.split(' ')[0];
      const fallbackMedia = await fetchAniListMedia(fallbackQuery);
      if (fallbackMedia && fallbackMedia.length > 0) {
        mediaList.push(...fallbackMedia);
      }
    }

    if (mediaList.length === 0) {
      console.error(`  CRITICAL: Could not find any images for "${query}"!`);
      continue;
    }

    // Determine how many images this article needs
    const existingIncontent = (article.body || []).filter(b => b._key && b._key.startsWith('incontent_'));
    const neededCount = Math.max(existingIncontent.length, 1);

    // Get current usage index for this query
    const currentIndex = franchiseUsageIndex.get(query) || 0;
    const selectedMedia = [];

    for (let i = 0; i < neededCount; i++) {
      const idx = (currentIndex + i) % mediaList.length;
      selectedMedia.push(mediaList[idx]);
    }
    franchiseUsageIndex.set(query, currentIndex + neededCount);

    // Download and upload each image
    const uploadedImages = [];
    for (let i = 0; i < selectedMedia.length; i++) {
      const media = selectedMedia[i];
      const imgUrl = media.banner || media.cover;
      console.log(`  Uploading image ${i + 1}/${selectedMedia.length}: ${media.title} (${imgUrl.slice(0, 60)}...)`);
      
      const uploaded = await uploadImageToR2(imgUrl, `${slug}-${i}`, token);
      uploadedImages.push(uploaded);
      await sleep(200); // polite pause
    }

    uploadedImageMap.set(slug, uploadedImages);

    // Construct new body
    // If the article already had incontent_ blocks, replace them in place!
    // If the article had 0 images, insert after the first H2 (or H3/paragraph 2)
    const newBody = [];
    let imageInsertIndex = 0;

    const hasIncontent = (article.body || []).some(b => b._key && b._key.startsWith('incontent_'));

    if (hasIncontent) {
      for (const block of (article.body || [])) {
        if (block._key && block._key.startsWith('incontent_')) {
          if (imageInsertIndex < uploadedImages.length) {
            const img = uploadedImages[imageInsertIndex++];
            newBody.push({
              _type: 'image',
              _key: `incontent_${crypto.randomUUID().slice(0, 9)}`,
              alt: `${animeName || title} - ${block.alt || 'Official Artwork'}`,
              caption: '',
              asset: {
                r2Key: img.r2Key,
                publicUrl: img.publicUrl
              }
            });
          }
        } else {
          newBody.push(block);
        }
      }
    } else {
      // Find insertion point: after first H2 (and following paragraph)
      let inserted = false;
      let firstHeadingSeen = false;
      for (let i = 0; i < (article.body || []).length; i++) {
        const block = article.body[i];
        newBody.push(block);
        if (['h2', 'h3'].includes(block.style) && !firstHeadingSeen) {
          firstHeadingSeen = true;
          // check if next block is a paragraph
          if (i + 1 < article.body.length && (!article.body[i + 1].style || article.body[i + 1].style === 'normal')) {
            newBody.push(article.body[i + 1]);
            i++; // skip next since added
          }
          const img = uploadedImages[0];
          newBody.push({
            _type: 'image',
            _key: `incontent_${crypto.randomUUID().slice(0, 9)}`,
            alt: `${animeName || title} - Official Artwork`,
            caption: '',
            asset: {
              r2Key: img.r2Key,
              publicUrl: img.publicUrl
            }
          });
          inserted = true;
        }
      }
      if (!inserted && uploadedImages.length > 0) {
        // Fallback: insert after block 2
        const insertPos = Math.min(2, newBody.length);
        const img = uploadedImages[0];
        newBody.splice(insertPos, 0, {
          _type: 'image',
          _key: `incontent_${crypto.randomUUID().slice(0, 9)}`,
          alt: `${animeName || title} - Official Artwork`,
          caption: '',
          asset: {
            r2Key: img.r2Key,
            publicUrl: img.publicUrl
          }
        });
      }
    }

    // Update in MongoDB
    if (!isDryRun) {
      await db.collection('articles').updateOne(
        { _id: article._id },
        { $set: { body: newBody } }
      );
      console.log(`  Updated MongoDB article ${slug} with ${uploadedImages.length} relevant image(s).`);
    } else {
      console.log(`  [DRY-RUN] Would update MongoDB article ${slug} with ${uploadedImages.length} relevant image(s).`);
    }
  }

  // Now process Spanish target articles
  console.log(`\nProcessing ${esTargets.length} Spanish articles...`);
  for (const esArticle of esTargets) {
    const esSlug = esArticle.slug;
    const enSlug = SPANISH_EN_SIBLINGS[esSlug];
    console.log(`\n[ES] Article: "${esArticle.title}" (sibling EN: ${enSlug})`);

    let imagesToUse = enSlug ? uploadedImageMap.get(enSlug) : null;
    if (!imagesToUse || imagesToUse.length === 0) {
      // Find by title or AniList directly
      const query = SLUG_QUERY_MAP[esSlug] || esArticle.animeName || esArticle.tags?.[0] || 'Anime';
      const mediaList = await fetchAniListMedia(query);
      if (mediaList && mediaList.length > 0) {
        const media = mediaList[0];
        const uploaded = await uploadImageToR2(media.banner || media.cover, `es-${esSlug}`, token);
        imagesToUse = [uploaded];
      }
    }

    if (!imagesToUse || imagesToUse.length === 0) {
      console.error(`  Warning: Could not get images for Spanish article ${esSlug}`);
      continue;
    }

    const newBody = [];
    let imageInsertIndex = 0;
    const hasIncontent = (esArticle.body || []).some(b => b._key && b._key.startsWith('incontent_'));

    if (hasIncontent) {
      for (const block of (esArticle.body || [])) {
        if (block._key && block._key.startsWith('incontent_')) {
          const img = imagesToUse[imageInsertIndex % imagesToUse.length];
          imageInsertIndex++;
          newBody.push({
            _type: 'image',
            _key: `incontent_${crypto.randomUUID().slice(0, 9)}`,
            alt: `${esArticle.animeName || esArticle.title} - ${block.alt || 'Arte oficial'}`,
            caption: '',
            asset: {
              r2Key: img.r2Key,
              publicUrl: img.publicUrl
            }
          });
        } else {
          newBody.push(block);
        }
      }
    } else {
      let inserted = false;
      let firstHeadingSeen = false;
      for (let i = 0; i < (esArticle.body || []).length; i++) {
        const block = esArticle.body[i];
        newBody.push(block);
        if (['h2', 'h3'].includes(block.style) && !firstHeadingSeen) {
          firstHeadingSeen = true;
          if (i + 1 < esArticle.body.length && (!esArticle.body[i + 1].style || esArticle.body[i + 1].style === 'normal')) {
            newBody.push(esArticle.body[i + 1]);
            i++;
          }
          const img = imagesToUse[0];
          newBody.push({
            _type: 'image',
            _key: `incontent_${crypto.randomUUID().slice(0, 9)}`,
            alt: `${esArticle.animeName || esArticle.title} - Arte oficial`,
            caption: '',
            asset: {
              r2Key: img.r2Key,
              publicUrl: img.publicUrl
            }
          });
          inserted = true;
        }
      }
      if (!inserted) {
        const insertPos = Math.min(2, newBody.length);
        const img = imagesToUse[0];
        newBody.splice(insertPos, 0, {
          _type: 'image',
          _key: `incontent_${crypto.randomUUID().slice(0, 9)}`,
          alt: `${esArticle.animeName || esArticle.title} - Arte oficial`,
          caption: '',
          asset: {
            r2Key: img.r2Key,
            publicUrl: img.publicUrl
          }
        });
      }
    }

    if (!isDryRun) {
      await db.collection('articles').updateOne(
        { _id: esArticle._id },
        { $set: { body: newBody } }
      );
      console.log(`  Updated Spanish MongoDB article ${esSlug}.`);
    } else {
      console.log(`  [DRY-RUN] Would update Spanish MongoDB article ${esSlug}.`);
    }
  }

  await client.close();
  console.log('\nAll articles processed successfully!');
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
