import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mapJikanAnime } from '../../src/lib/tools/providers/tenrai.ts';
import { providerReleaseDate, releaseDay, releaseLabel, resolveReleaseDate, splitUpcomingPremieres } from '../../src/lib/tools/release-date.ts';

test('Tenrai preserves a year-only listing instead of advertising January 1', () => {
  const mapped = mapJikanAnime({
    mal_id: 62516, url: 'https://myanimelist.net/anime/62516/', title: 'DAN DA DAN Season 3', type: 'TV', status: 'Not yet aired',
    aired: { from: '2027', prop: { from: { year: 2027, month: null, day: null } } },
  }, '2026-12-07T00:00:00.000Z');
  assert.equal(mapped.airedFrom, '2027-01-01T00:00:00.000Z', 'legacy sort key is unchanged');
  assert.deepEqual(mapped.releaseDate, { precision: 'year', year: 2027 });
  assert.equal(releaseDay(resolveReleaseDate({ ...mapped, slug: 'dan-da-dan-season-3' })), undefined);
});

test('the provider parts outrank synthesized timestamps and preserve explicit Jan 1', () => {
  const from = '2027-01-01T00:00:00+00:00';
  assert.deepEqual(providerReleaseDate({ from, prop: { from: { year: 2027 } } }), { precision: 'year', year: 2027 });
  assert.equal(releaseDay(providerReleaseDate({ from, prop: { from: { year: 2027, month: 1, day: 1 } } })), '2027-01-01');
  assert.equal(releaseLabel(providerReleaseDate({ from: '2027-04' })), 'April 2027');
  assert.equal(releaseLabel(providerReleaseDate({ from: '2027-02-29' })), 'February 2027');
});

test('calendar separates real January 1, legacy placeholders, and sourced release windows', () => {
  const upcoming = (slug: string, airedFrom: string, releaseDate?: ReturnType<typeof providerReleaseDate>) =>
    ({ slug, airedFrom, releaseDate, status: 'upcoming', format: 'movie' });
  const god = upcoming('one-piece-film-god-valley', '2027-01-01T00:00:00.000Z');
  const dan = upcoming('dan-da-dan-season-3', '2027-01-01T00:00:00.000Z');
  const haikyu = upcoming('haikyuu-movie-vs-chiisana-kyojin', '2027-01-01T00:00:00.000Z');
  const month = upcoming('month-placeholder', '2027-04-01T00:00:00.000Z');
  const exact = upcoming('real-jan-1', '2027-01-01T00:00:00.000Z', providerReleaseDate({ prop: { from: { year: 2027, month: 1, day: 1 } } }));
  const apo = upcoming('the-apothecary-diaries-movie', '2026-12-11T00:00:00.000Z');
  const { dated, announced } = splitUpcomingPremieres([god, dan, haikyu, month, exact, apo], Date.parse('2026-12-07T05:00:00Z'));
  assert.deepEqual(dated.map(({ item, date }) => [item.slug, date]), [['the-apothecary-diaries-movie', '2026-12-11'], ['real-jan-1', '2027-01-01']]);
  const labels = Object.fromEntries(announced.map(({ item, release }) => [item.slug, releaseLabel(release)]));
  assert.deepEqual(labels, { 'dan-da-dan-season-3': '2027', 'haikyuu-movie-vs-chiisana-kyojin': '2027', 'month-placeholder': 'April 2027', 'one-piece-film-god-valley': 'Summer 2027' });
  assert.equal(releaseDay(resolveReleaseDate({ ...god, releaseDate: { precision: 'day', date: '2027-08-12' } })), '2027-08-12');
  assert.equal(releaseDay(resolveReleaseDate({ ...exact, status: 'finished', releaseDate: undefined })), '2027-01-01');
});
