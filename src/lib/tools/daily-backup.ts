// A frozen alternate schedule built from verified AnimeSparks catalog records
// (MyAnimeList via Tenrai). Keep the dates, order, and records stable so a deploy
// or catalog refresh cannot change a puzzle already drawn from this backup.
import { buildClues, utcDateKey } from './daily.ts';

type CatalogRow = readonly [
  slug: string, title: string, alternative: string | null, format: string,
  year: number, season: string | null, genres: string[], studios: string[],
  episodes: number | null, source: string | null,
];

const BACKUP_EPOCH = Date.UTC(2026, 11, 7);
const DAY_MS = 86_400_000;
const catalog: readonly CatalogRow[] = [
  ["attack-on-titan","Attack on Titan","Shingeki no Kyojin","tv",2013,"spring",["Action","Award Winning","Drama"],["Wit Studio"],25,"Manga"],
  ["death-note","Death Note",null,"tv",2006,"fall",["Supernatural","Suspense"],["Madhouse"],37,"Manga"],
  ["fullmetal-alchemist-brotherhood","Fullmetal Alchemist: Brotherhood",null,"tv",2009,"spring",["Action","Adventure","Drama"],["Bones"],64,"Manga"],
  ["one-punch-man","One-Punch Man","One Punch Man","tv",2015,"fall",["Action","Comedy"],["Madhouse"],12,"Web manga"],
  ["demon-slayer-kimetsu-no-yaiba","Demon Slayer: Kimetsu no Yaiba","Kimetsu no Yaiba","tv",2019,"spring",["Action","Award Winning","Supernatural"],["ufotable"],26,"Manga"],
  ["my-hero-academia","My Hero Academia","Boku no Hero Academia","tv",2016,"spring",["Action"],["Bones"],13,"Manga"],
  ["sword-art-online","Sword Art Online",null,"tv",2012,"summer",["Action","Adventure","Fantasy"],["A-1 Pictures"],25,"Light novel"],
  ["hunter-x-hunter","Hunter x Hunter","Hunter x Hunter (2011)","tv",2011,"fall",["Action","Adventure","Fantasy"],["Madhouse"],148,"Manga"],
  ["naruto","Naruto",null,"tv",2002,"fall",["Action","Adventure","Fantasy"],["Studio Pierrot"],220,"Manga"],
  ["jujutsu-kaisen","Jujutsu Kaisen",null,"tv",2020,"fall",["Action","Award Winning","Supernatural"],["MAPPA"],24,"Manga"],
  ["tokyo-ghoul","Tokyo Ghoul",null,"tv",2014,"summer",["Action","Fantasy","Horror"],["Studio Pierrot"],12,"Manga"],
  ["your-name","Your Name.","Kimi no Na wa.","movie",2016,"summer",["Award Winning","Drama"],["CoMix Wave Films"],1,"Original"],
  ["steins-gate","Steins;Gate",null,"tv",2011,"spring",["Drama","Sci-Fi","Suspense"],["White Fox"],24,"Visual novel"],
  ["a-silent-voice","A Silent Voice","Koe no Katachi","movie",2016,"summer",["Award Winning","Drama"],["Kyoto Animation"],1,"Manga"],
  ["re-zero-starting-life-in-another-world","Re:ZERO -Starting Life in Another World-","Re:Zero kara Hajimeru Isekai Seikatsu","tv",2016,"spring",["Drama","Fantasy","Suspense"],["White Fox"],25,"Light novel"],
  ["code-geass-lelouch-of-the-rebellion","Code Geass: Lelouch of the Rebellion","Code Geass: Hangyaku no Lelouch","tv",2006,"fall",["Award Winning","Drama","Sci-Fi"],["Sunrise"],25,"Original"],
  ["your-lie-in-april","Your Lie in April","Shigatsu wa Kimi no Uso","tv",2014,"fall",["Drama","Romance"],["A-1 Pictures"],22,"Manga"],
  ["toradora","Toradora!",null,"tv",2008,"fall",["Drama","Romance"],["J.C.Staff"],25,"Light novel"],
  ["mob-psycho-100","Mob Psycho 100",null,"tv",2016,"summer",["Action","Comedy","Supernatural"],["Bones"],12,"Web manga"],
  ["noragami","Noragami",null,"tv",2014,"winter",["Action","Supernatural"],["Bones"],12,"Manga"],
  ["erased","Erased","Boku dake ga Inai Machi","tv",2016,"winter",["Mystery","Suspense"],["A-1 Pictures"],12,"Manga"],
  ["akame-ga-kill","Akame ga Kill!",null,"tv",2014,"summer",["Action","Fantasy"],["White Fox"],24,"Manga"],
  ["bleach","Bleach",null,"tv",2004,"fall",["Action","Adventure","Supernatural"],["Studio Pierrot"],366,"Manga"],
  ["assassination-classroom","Assassination Classroom","Ansatsu Kyoushitsu","tv",2015,"winter",["Action","Comedy"],["Lerche"],22,"Manga"],
  ["the-seven-deadly-sins","The Seven Deadly Sins","Nanatsu no Taizai","tv",2014,"fall",["Action","Adventure","Fantasy"],["A-1 Pictures"],24,"Manga"],
  ["angel-beats","Angel Beats!",null,"tv",2010,"spring",["Drama","Fantasy"],["P.A. Works"],13,"Original"],
  ["haikyu","Haikyu!!","Haikyuu!!","tv",2014,"spring",["Sports"],["Production I.G"],25,"Manga"],
  ["konosuba-gods-blessing-on-this-wonderful-world","KonoSuba: God's Blessing on This Wonderful World!","Kono Subarashii Sekai ni Shukufuku wo!","tv",2016,"winter",["Adventure","Comedy","Fantasy"],["Studio Deen"],10,"Light novel"],
  ["the-promised-neverland","The Promised Neverland","Yakusoku no Neverland","tv",2019,"winter",["Mystery","Suspense"],["CloverWorks"],12,"Manga"],
  ["cowboy-bebop","Cowboy Bebop",null,"tv",1998,"spring",["Action","Award Winning","Sci-Fi"],["Sunrise"],26,"Original"],
  ["blue-exorcist","Blue Exorcist","Ao no Exorcist","tv",2011,"spring",["Action","Supernatural"],["A-1 Pictures"],25,"Manga"],
  ["neon-genesis-evangelion","Neon Genesis Evangelion","Shinseiki Evangelion","tv",1995,"fall",["Avant Garde","Award Winning","Drama"],["Gainax","Tatsunoko Production"],26,"Original"],
  ["parasyte-the-maxim","Parasyte: The Maxim","Kiseijuu: Sei no Kakuritsu","tv",2014,"fall",["Action","Horror","Sci-Fi"],["Madhouse"],24,"Manga"],
  ["spirited-away","Spirited Away","Sen to Chihiro no Kamikakushi","movie",2001,"summer",["Adventure","Award Winning","Fantasy"],["Studio Ghibli"],1,"Original"],
  ["chainsaw-man","Chainsaw Man",null,"tv",2022,"fall",["Action","Fantasy"],["MAPPA"],12,"Manga"],
  ["violet-evergarden","Violet Evergarden",null,"tv",2018,"winter",["Drama"],["Kyoto Animation"],13,"Light novel"],
  ["rascal-does-not-dream-of-bunny-girl-senpai","Rascal Does Not Dream of Bunny Girl Senpai","Seishun Buta Yarou wa Bunny Girl Senpai no Yume wo Minai","tv",2018,"fall",["Drama","Romance","Supernatural"],["CloverWorks"],13,"Light novel"],
  ["dr-stone","Dr. Stone",null,"tv",2019,"summer",["Adventure","Comedy"],["TMS Entertainment"],24,"Manga"],
  ["kaguya-sama-love-is-war","Kaguya-sama: Love is War","Kaguya-sama wa Kokurasetai: Tensai-tachi no Renai Zunousen","tv",2019,"winter",["Comedy","Romance"],["A-1 Pictures"],12,"Manga"],
  ["black-clover","Black Clover",null,"tv",2017,"fall",["Action","Fantasy"],["Studio Pierrot"],170,"Manga"],
  ["spy-x-family","Spy x Family",null,"tv",2022,"spring",["Action","Award Winning","Comedy"],["Wit Studio","CloverWorks"],12,"Manga"],
  ["death-parade","Death Parade",null,"tv",2015,"winter",["Drama","Fantasy","Suspense"],["Madhouse"],12,"Original"],
  ["jojos-bizarre-adventure-2012","JoJo's Bizarre Adventure (2012)","JoJo no Kimyou na Bouken (TV)","tv",2012,"fall",["Action","Adventure","Supernatural"],["David Production"],26,"Manga"],
  ["vinland-saga","Vinland Saga",null,"tv",2019,"summer",["Action","Adventure","Drama"],["Wit Studio"],24,"Manga"],
  ["kill-la-kill","Kill la Kill",null,"tv",2013,"fall",["Action","Comedy","Fantasy"],["Trigger"],24,"Original"],
  ["fairy-tail","Fairy Tail",null,"tv",2009,"fall",["Action","Adventure","Fantasy"],["Satelight","A-1 Pictures"],175,"Manga"],
  ["darling-in-the-franxx","DARLING in the FRANXX","Darling in the FranXX","tv",2018,"winter",["Drama","Romance","Sci-Fi"],["A-1 Pictures","Trigger"],24,"Original"],
  ["another","Another",null,"tv",2012,"winter",["Horror","Mystery"],["P.A. Works"],12,"Novel"],
  ["soul-eater","Soul Eater",null,"tv",2008,"spring",["Action","Comedy","Fantasy"],["Bones"],51,"Manga"],
  ["gurren-lagann","Gurren Lagann","Tengen Toppa Gurren Lagann","tv",2007,"spring",["Adventure","Award Winning","Sci-Fi"],["Gainax"],27,"Original"],
  ["the-rising-of-the-shield-hero","The Rising of the Shield Hero","Tate no Yuusha no Nariagari","tv",2019,"winter",["Action","Adventure","Drama"],["Kinema Citrus"],25,"Light novel"],
  ["charlotte","Charlotte",null,"tv",2015,"summer",["Drama"],["P.A. Works"],13,"Original"],
  ["overlord","Overlord",null,"tv",2015,"summer",["Action","Adventure","Fantasy"],["Madhouse"],13,"Light novel"],
  ["psycho-pass","Psycho-Pass",null,"tv",2012,"fall",["Action","Mystery","Sci-Fi"],["Production I.G"],22,"Original"],
  ["anohana-the-flower-we-saw-that-day","Anohana: The Flower We Saw That Day","Ano Hi Mita Hana no Namae wo Bokutachi wa Mada Shiranai.","tv",2011,"spring",["Drama","Supernatural"],["A-1 Pictures"],11,"Original"],
  ["horimiya","Horimiya",null,"tv",2021,"winter",["Romance"],["CloverWorks"],13,"Manga"],
  ["that-time-i-got-reincarnated-as-a-slime","That Time I Got Reincarnated as a Slime","Tensei shitara Slime Datta Ken","tv",2018,"fall",["Action","Comedy","Fantasy"],["8bit"],24,"Manga"],
  ["the-devil-is-a-part-timer","The Devil is a Part-Timer!","Hataraku Maou-sama!","tv",2013,"spring",["Comedy","Supernatural"],["White Fox"],13,"Light novel"],
  ["kakegurui","Kakegurui",null,"tv",2017,"summer",["Drama","Mystery","Suspense"],["MAPPA"],12,"Manga"],
  ["fate-zero","Fate/Zero",null,"tv",2011,"fall",["Action","Fantasy"],["ufotable"],13,"Light novel"],
  ["my-teen-romantic-comedy-snafu","My Teen Romantic Comedy SNAFU","Yahari Ore no Seishun Love Comedy wa Machigatteiru.","tv",2013,"spring",["Comedy","Romance"],["Brain's Base"],13,"Light novel"],
];

export function backupPuzzleForDate(date: string) {
  const timestamp = Date.parse(`${date}T00:00:00Z`);
  if (!Number.isFinite(timestamp) || timestamp < BACKUP_EPOCH || utcDateKey(timestamp) !== date) return null;
  const offset = (timestamp - BACKUP_EPOCH) / DAY_MS;
  // 23 and 61 are coprime: no title can repeat until all 61 have appeared.
  const [slug, title, alternative, format, year, season, genres, studios, episodes, source] =
    catalog[(18 + offset * 23) % catalog.length];
  const titleWords = title.match(/[\p{L}\p{N}]+/gu) || [];
  const clues = buildClues({
    format, season: season ?? undefined, year, genres, themes: [], studios,
    episodes, sourceMaterial: source ?? undefined, demographics: [], mainCharacters: [],
  });
  clues[4] = `The listed English title starts with “${titleWords[0]?.[0]}”.`;
  clues[5] = `The listed English title has ${titleWords.length} ${titleWords.length === 1 ? 'word' : 'words'} (ignoring punctuation).`;
  return { date, clues, answer: { slug, title, alternatives: alternative ? [alternative] : [] } };
}
