export const EPISODE_COUNTER_PATH = '/tools/anime-episode-counter';
export const EPISODE_CHECKED_DATE = '2026-12-09';

export interface EpisodeRun {
  name: string;
  aired: number;
  minutes: number;
  source: [name: string, url: string];
}
export interface EpisodePilot {
  slug: string;
  name: string;
  aliases?: string[];
  titleScope: string;
  status: string;
  // Only source-checked TV runs; do not derive the scope from franchise relations.
  runs: EpisodeRun[];
  note: string;
  fillerSlug?: string;
  standalone?: boolean;
  ongoing?: { mal: number };
}
const run = (name: string, aired: number, minutes: number, source: string, url: string): EpisodeRun =>
  ({ name, aired, minutes, source: [source, url] });
export const EPISODE_PILOT: EpisodePilot[] = [
  { slug: 'bleach', name: 'Bleach', aliases: ['TYBW', 'Thousand-Year Blood War'], titleScope: 'Combined TV total', status: 'TV runs complete', fillerSlug: 'bleach',
    runs: [
      run('Bleach (2004–2012)', 366, 24, 'Official Bleach anime site', 'https://bleach-anime.com/en/'),
      run('Bleach: Thousand-Year Blood War', 50, 24, 'Official TYBW broadcast and streaming schedule', 'https://bleach-anime.com/onair/'),
    ], note: 'The 366-episode original series and the 50-episode sequel are separate runs. The combined TV total excludes all films and specials. TYBW lists 13, 13, 14, and 10 episodes across its four broadcast parts, with continuous numbering.' },
  { slug: 'naruto', name: 'Naruto', aliases: ['Naruto Shippuden', 'Shippuuden'], titleScope: 'Original series + Shippuden', status: 'Both TV runs complete', fillerSlug: 'naruto',
    runs: [
      run('Naruto (2002)', 220, 23, 'Official Naruto episode guide', 'https://naruto-official.com/en/anime/naruto1'),
      run('Naruto Shippuden', 500, 23, 'VIZ: Shippuden complete series', 'https://cpg.viz.com/brands/naruto-shippuden'),
    ], note: 'Naruto on its own is 220 episodes. Shippuden adds 500. The combined total does not count Boruto, films, or specials.' },
  { slug: 'one-piece', name: 'One Piece', aliases: ['Elbaph', 'Elbaf', 'OP'], titleScope: 'Numbered TV episodes aired', status: 'Ongoing series', fillerSlug: 'one-piece', ongoing: { mal: 21 },
    runs: [run('One Piece (1999 TV anime)', 1180, 24, 'Official One Piece episode index', 'https://one-piece.com/anime/')],
    note: 'This is the latest verified number for the ongoing 1999 TV anime, not an announced final total. Movies, recap specials and remake projects are not included.' },
  { slug: 'death-note', name: 'Death Note', titleScope: 'Original TV run', status: 'TV run complete', fillerSlug: 'death-note', standalone: true,
    runs: [run('Death Note (2006 TV anime)', 37, 23, 'VIZ: Death Note complete anime', 'https://www.viz.com/death-note')],
    note: 'The full animated story is one 37-episode TV run. The ReLight recap specials and live-action adaptations are separate and not included.' },
  { slug: 'hunter-x-hunter', name: 'Hunter x Hunter', aliases: ['HxH', 'Hunter Hunter'], titleScope: '2011 adaptation', status: '2011 TV run complete', fillerSlug: 'hunter-x-hunter',
    runs: [run('Hunter x Hunter (2011)', 148, 23, 'VIZ: Hunter x Hunter', 'https://cpg.viz.com/brands/hunter-x-hunter')],
    note: 'This count is for the 2011 adaptation. The 1999 adaptation revisits some of the same material, so adding its episodes would not give you one continuous viewing total.' },
  { slug: 'fullmetal-alchemist-brotherhood', name: 'Fullmetal Alchemist: Brotherhood', aliases: ['FMAB', 'Fullmetal Alchemist'], titleScope: 'Brotherhood TV series', status: 'TV run complete', fillerSlug: 'fullmetal-alchemist-brotherhood',
    runs: [run('Fullmetal Alchemist: Brotherhood', 64, 24, 'Warner Bros. Discovery / Crunchyroll', 'https://press.wbd.com/us/media-release/hbo-max/hbo-max-and-crunchyroll-team-bring-fans-more-anime-may-27th')],
    note: 'The 2003 Fullmetal Alchemist series is a separate adaptation. Brotherhood’s OVAs and film are not part of its 64-episode TV count.' },
  { slug: 'cowboy-bebop', name: 'Cowboy Bebop', titleScope: 'Original animated TV run', status: 'TV run complete',
    runs: [run('Cowboy Bebop (1998 anime)', 26, 24, 'Sunrise: original broadcast and complete run', 'https://www.sunrise-world.net/titles/pickup_041.php')],
    note: 'The full Japanese run was 26 episodes. Its initial TV Tokyo broadcast was shorter; this count excludes the anime film and the live-action adaptation.' },
  { slug: 'chainsaw-man', name: 'Chainsaw Man', aliases: ['CSM', 'Reze Arc'], titleScope: 'Season 1 TV episodes', status: 'Season 1 complete',
    runs: [run('Chainsaw Man Season 1', 12, 24, 'Official Chainsaw Man episode guide', 'https://chainsawman.dog/tvseries/episodes/')],
    note: 'The Reze Arc continues the story in a film, not as Episode 13. The two compilation releases recap Season 1 rather than adding episodes to it.' },
  { slug: 'vinland-saga', name: 'Vinland Saga', titleScope: 'Seasons 1 and 2', status: 'Both listed seasons complete',
    runs: [
      run('Vinland Saga Season 1', 24, 24, 'Official Vinland Saga episode guide', 'https://vinlandsaga.jp/story/?id=3615&season=1'),
      run('Vinland Saga Season 2', 24, 25, 'Official Vinland Saga episode guide', 'https://vinlandsaga.jp/story/?id=6396&season=2'),
    ], note: 'Both TV seasons have 24 episodes. Shorts and previews are not counted; 48 is the total for the two listed seasons.' },
  { slug: 'demon-slayer-kimetsu-no-yaiba', name: 'Demon Slayer', aliases: ['Kimetsu no Yaiba', 'Mugen Train', 'Hashira Training'], titleScope: 'TV arcs only', status: 'Listed TV arcs complete', fillerSlug: 'demon-slayer-kimetsu-no-yaiba',
    runs: [
      run('Tanjiro Kamado, Unwavering Resolve', 26, 23, 'Crunchyroll: Season 1 episode 26', 'https://www.crunchyroll.com/watch/GD9UV2MZM/new-mission'),
      run('Mugen Train (TV version)', 7, 24, 'Official Mugen Train TV episode guide', 'https://demonslayer-anime.com/mugentrainarc/story/'),
      run('Entertainment District', 11, 26, 'Official Entertainment District Blu-ray', 'https://demonslayer-anime.com/blu-ray/entertainmentdistrictarc.html'),
      run('Swordsmith Village', 11, 28, 'Official Swordsmith Village episode guide', 'https://demonslayer-anime.com/sva/story/11.html'),
      run('Hashira Training', 8, 29, 'Official Hashira Training Blu-ray', 'https://demonslayer-anime.com/hta/blu-ray/'),
    ], note: 'The TV total counts Mugen Train’s seven-episode TV cut once. It excludes the Mugen Train film, recap screenings, and the Infinity Castle films. Extended episodes can make actual watch time longer.' },
];

export interface AiredSnapshot {
  episodesAired?: number | null;
  episodes?: number | null;
  episodesAiredCheckedAt?: string | null;
}
export function makeEpisodeCount(pilot: EpisodePilot, latest?: AiredSnapshot, now = Date.now()) {
  const snapshotTime = Date.parse(latest?.episodesAiredCheckedAt ?? '');
  const baselineTime = Date.parse(EPISODE_CHECKED_DATE);
  const cap = latest?.episodes;
  const aired = latest?.episodesAired;
  const baseline = pilot.runs[0].aired;
  // Only a newer observed aired count can advance the first ongoing TV run.
  // A missing, older, future-dated, regressive or announced count never does.
  const accept = Boolean(pilot.ongoing && Number.isSafeInteger(aired) && aired! > baseline
    && snapshotTime > baselineTime && snapshotTime <= now && (!cap || aired! <= cap));
  const runs = pilot.runs.map((item, index) => index === 0 && accept ? { ...item, aired: aired! } : item);
  return {
    ...pilot, runs,
    episodes: runs.reduce((sum, item) => sum + item.aired, 0),
    minutes: runs.reduce((sum, item) => sum + item.aired * item.minutes, 0),
    checkedDate: accept ? latest!.episodesAiredCheckedAt!.slice(0, 10) : EPISODE_CHECKED_DATE,
    snapshotAdvanced: accept,
  };
}
export type EpisodeCount = ReturnType<typeof makeEpisodeCount>;
export function episodeCountHref(pilot: EpisodePilot) {
  return pilot.standalone ? `${EPISODE_COUNTER_PATH}/${pilot.slug}` : `/tools/anime-watch-order/${pilot.slug}#episode-count`;
}
