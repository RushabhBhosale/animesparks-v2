import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EPISODE_PILOT, episodeCountHref, makeEpisodeCount } from '../../src/lib/tools/episode-count.ts';

const check = (slug: string) => {
  const item = EPISODE_PILOT.find(candidate => candidate.slug === slug);
  assert.ok(item);
  return item;
};

test('the pilot has ten unique, sourced TV scopes', () => {
  assert.equal(EPISODE_PILOT.length, 10);
  assert.equal(new Set(EPISODE_PILOT.map(x => x.slug)).size, 10);
  assert.deepEqual(EPISODE_PILOT.filter(x => x.standalone).map(x => x.slug), ['death-note']);
  for (const item of EPISODE_PILOT) {
    for (const run of item.runs) {
      assert.ok(Number.isSafeInteger(run.aired) && run.aired > 0);
      assert.match(run.source[1], /^https:\/\//);
      assert.ok(run.minutes > 0);
    }
  }
});
test('different TV runs and alternate adaptations are not double-counted', () => {
  const bleach = makeEpisodeCount(check('bleach'));
  assert.deepEqual(bleach.runs.map(run => run.aired), [366, 50]);
  assert.equal(bleach.episodes, 416);
  assert.equal(bleach.minutes, 9984);
  assert.equal(makeEpisodeCount(check('naruto')).episodes, 720);
  assert.equal(makeEpisodeCount(check('demon-slayer-kimetsu-no-yaiba')).episodes, 63);
  assert.equal(makeEpisodeCount(check('hunter-x-hunter')).episodes, 148);
  assert.equal(makeEpisodeCount(check('death-note')).episodes, 37);
});
test('ongoing counts advance only from observed, current catalog snapshots', () => {
  const baseline = check('one-piece');
  const when = Date.parse('2026-12-23T20:00:00Z');
  const days = (episodesAired: number, stamp: string, episodes?: number) =>
    makeEpisodeCount(baseline, { episodesAired, episodesAiredCheckedAt: stamp, episodes }, when);
  assert.equal(makeEpisodeCount(baseline, { episodes: 1200 }, when).episodes, 1180);
  assert.equal(days(1181, 'invalid').episodes, 1180);
  assert.equal(days(1181, '2026-12-08').episodes, 1180);
  assert.equal(days(1181, '2026-12-24').episodes, 1180);
  assert.equal(days(1179, '2026-12-22').episodes, 1180);
  assert.equal(days(1201, '2026-12-22', 1200).episodes, 1180);
  const observed = days(1181, '2026-12-22', 1200);
  assert.equal(observed.episodes, 1181);
  assert.equal(observed.checkedDate, '2026-12-22');
  assert.equal(observed.snapshotAdvanced, true);
  assert.equal(makeEpisodeCount(check('death-note'), { episodesAired: 39, episodesAiredCheckedAt: '2026-12-22' }, when).episodes, 37);
});
test('existing URLs are kept, with a standalone count only where needed', () => {
  assert.equal(episodeCountHref(check('naruto')), '/tools/anime-watch-order/naruto#episode-count');
  assert.equal(episodeCountHref(check('death-note')), '/tools/anime-episode-counter/death-note');
});
