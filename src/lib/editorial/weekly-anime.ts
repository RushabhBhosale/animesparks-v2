/** Replace this dated editorial edition in place; the public route stays stable. */
export const weeklyAnimePath = '/anime-to-watch-this-week';
export const weekendGuidePath = '/blog/best-anime-to-binge-watch-over-a-weekend';
export const weeklyAnimeEdition = {
  date: '2026-12-07',
  label: 'December 7, 2026',
  theme: 'Mysteries with a payoff, romances that take their time',
  intro: 'Start with Odd Taxi if you want a mystery you can finish, Skip and Loafer if you want something gentler, or The Apothecary Diaries if you want a longer show to settle into. This first edition favors shows with a mystery worth finishing or a friendship worth following. With the Apothecary Diaries film headed to Japanese theaters on December 11, it’s also a good week to meet Maomao from the beginning.',
};

type Pick = {
  slug: string;
  title: string;
  genre: string;
  start: string;
  badge?: string;
  note: string;
  source: string;
  guide?: { label: string; href: string; };
  art?: { src: string; alt: string; width: number; height: number; credit: string; };
};

export const weeklyAnimePicks: readonly Pick[] = [
  {
    slug: 'odd-taxi', title: 'Odd Taxi', genre: 'Crime mystery', start: 'Start with the TV series', badge: 'Best short binge',
    note: 'Odokawa drives a taxi, takes fares, and mostly keeps his opinions to himself. Pay attention to what his passengers want other people to believe about them. A passing conversation can matter several episodes later, yet the show rarely underlines which details to remember. Pick this if you want a puzzle worth finishing in a weekend rather than a procedural you can watch out of order. Save the movie for after the series.',
    source: 'https://www.crunchyroll.com/watch/GVWU0ZMME/how-to-spend-a-long-night',
    guide: { label: 'What to watch after Odd Taxi', href: '/blog/is-odd-taxi-in-the-woods-worth-watching-after-anime' },
    art: { src: 'https://images.animesparks.blog/uploads/cms/2026/11/why-does-odokawa-see-animals-in-odd-taxi-are-the-characters--f3d45abe0a-640x360.webp', alt: 'Odokawa at the wheel of his taxi at night', width: 640, height: 360, credit: 'ODDTAXI production committee' },
  },
  {
    slug: 'skip-and-loafer', title: 'Skip and Loafer', genre: 'School life / romance', start: 'Try the first two episodes', badge: 'Best change of pace',
    note: 'Mitsumi arrives in Tokyo with a plan, and the people she meets are much harder to plan for. The pleasure is watching those friendships take shape without everyone landing neatly in a school-drama stereotype. Shima is charming, but the show spends just as much care on the classmates around him. Try it when you want a little romance without spending every episode waiting for a confession, or when you want something warm after a heavier mystery.',
    source: 'https://www.crunchyroll.com/series/G9VHN9185/skip-and-loafer',
  },
  {
    slug: 'the-apothecary-diaries', title: 'The Apothecary Diaries', genre: 'Palace mystery', start: 'Start with Season 1', badge: 'Best longer watch',
    note: 'Maomao is more interested in what caused a symptom than in who is supposed to be allowed to ask about it. That makes each palace case both a small puzzle and a lesson in how the court works. It is a good pick if you want the satisfaction of an answer most nights but also want something bigger to come back to. Start with the first season rather than the movie news or later relationship guides.',
    source: 'https://www.ntv.co.jp/english/pc/2023/10/The-Apothecary-Diaries.html',
    guide: { label: 'Read our Apothecary Diaries movie coverage', href: '/blog/apothecary-diaries-movie-imax-japan-theater-bonuses' },
    art: { src: 'https://images.animesparks.blog/sanity/e8f1b9ff563410932687c40d1643c0de9595ae85/e8f1b9ff563410932687c40d1643c0de9595ae85-1400x700.png', alt: 'Maomao and Jinshi look off to the left under a cloudy sky', width: 1400, height: 700, credit: 'The Apothecary Diaries production committee' },
  },
  {
    slug: 'the-fragrant-flower', title: 'The Fragrant Flower Blooms With Dignity', genre: 'Slow-burn romance', start: 'Start with the anime adaptation',
    note: 'Rintaro and Kaoruko are easy to root for because their relationship depends on how they treat one another, not on how long the show can maintain a misunderstanding. The small interactions do a lot of work, especially when the rivalry between their schools intrudes. Choose this over Skip and Loafer if you want the central romance to be the main story, with the friends around it adding texture rather than taking equal time.',
    source: 'https://www.netflix.com/title/82024665',
    guide: { label: 'Where the anime leaves off in the manga', href: '/blog/fragrant-flower-manga-after-anime' },
  },
  {
    slug: 'steins-gate', title: 'Steins;Gate', genre: 'Time-travel thriller', start: 'Start with the 2011 TV series',
    note: 'This is the one to save for a weekend when you can watch without multitasking. The lab banter and experiments initially feel like low-stakes play, and the thriller later gives those details weight. If you only have time for one episode tonight, do not judge it solely on the opening. Give the lab routine a chance to take shape, then stick with the original TV run before looking up alternate routes or sequels.',
    source: 'https://kadokawa-animation.jp/lineup/steinsgate',
    guide: { label: 'Check the Steins;Gate watch order', href: '/tools/anime-watch-order/steins-gate' },
  },
  {
    slug: 'bocchi-the-rock', title: 'Bocchi the Rock!', genre: 'Band comedy', start: 'Start with the TV series',
    note: 'Bocchi can play guitar, but being good at guitar alone in her room is very different from getting onstage with other people. The show gets plenty of jokes out of that gap, often by changing the animation style when her imagination runs away with her. Watch this in between heavier shows if you want an easy laugh that still cares about the work a band puts into learning to play together.',
    source: 'https://www.crunchyroll.com/series/GXJHM3P19/bocchi-the-rock',
  },
  {
    slug: 'pluto', title: 'Pluto', genre: 'Science-fiction detective drama', start: 'Set aside time for longer episodes',
    note: 'Inspector Gesicht is investigating murders involving humans and highly advanced robots. The bigger reason to watch is how much time the series gives the people drawn into his investigation, especially when a quicker show might treat them as clues and move on. It pairs well with Odd Taxi if you want another ensemble mystery, but its longer episodes make it a better fit for two unhurried evenings than for a quick watch before bed.',
    source: 'https://www.netflix.com/title/81281344',
  },
  {
    slug: 'a-place-further-than-the-universe', title: 'A Place Further Than the Universe', genre: 'Adventure / friendship', start: 'Watch from Episode 1',
    note: 'Four girls decide to go to Antarctica, and the decision hits harder because the show lingers on everything they have to do to make the trip real. There is as much satisfaction in seeing the expedition come together as there is in the destination itself. Pick this if you want a complete story with an ending to aim for, or if you have watched too many school series where big plans never make it past the classroom.',
    source: 'https://www.crunchyroll.com/series/GYK541EPR/a-place-further-than-the-universe',
  },
  {
    slug: 'mob-psycho-100', title: 'Mob Psycho 100', genre: 'Supernatural action / comedy', start: 'Start with Season 1',
    note: 'Mob could solve a lot of problems with psychic powers. He is more concerned with getting stronger in ordinary ways, making friends, and figuring out what he wants. That is what gives the explosive fights their weight. Pick this when you want a visually inventive action series where being the strongest person in the room is not treated as a personality, and not every worthwhile victory needs a bigger finishing move.',
    source: 'https://www.crunchyroll.com/series/GY190DKQR/mob-psycho-100',
  },
  {
    slug: 'frieren', title: 'Frieren: Beyond Journey’s End', genre: 'Reflective fantasy', start: 'Start with Season 1',
    note: 'Most fantasy parties start with a quest. Frieren starts after the famous quest, with an elf who is only beginning to notice what that stretch of her life meant to the people who shared it. Take it one or two episodes at a time if you want room for the quieter moments. It is the best choice here if you want to spend time in a fantasy world without rushing from one battle to the next.',
    source: 'https://www.crunchyroll.com/series/GG5H5XQX4/frieren-beyond-journeys-end',
  },
];
