import test from 'node:test';
import assert from 'node:assert/strict';
import { weeklyAnimeEdition, weeklyAnimePath, weeklyAnimePicks } from '../../src/lib/editorial/weekly-anime.ts';

test('The permanent edition has ten unique picks and exactly three featured choices', () => {
  assert.equal(weeklyAnimePath, '/anime-to-watch-this-week');
  assert.match(weeklyAnimeEdition.date, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(weeklyAnimePicks.length, 10);
  assert.equal(new Set(weeklyAnimePicks.map(pick => pick.slug)).size, 10);
  assert.deepEqual(weeklyAnimePicks.map((pick, i) => Boolean(pick.badge) === (i < 3)), Array(10).fill(true));
});

test('Picks have substantive editorial copy, valid paths, and credits for all art', () => {
  const body = [weeklyAnimeEdition.intro, ...weeklyAnimePicks.map(pick => pick.note)].join(' ');
  assert.ok(body.trim().split(/\s+/).length >= 800);
  for (const pick of weeklyAnimePicks) {
    assert.match(pick.slug, /^[a-z0-9-]+$/);
    assert.equal(new URL(pick.source).protocol, 'https:');
    if (pick.guide) assert.match(pick.guide.href, /^\/(blog|tools)\/[a-z0-9-]/);
    if (pick.art) {
      assert.equal(new URL(pick.art.src).hostname, 'images.animesparks.blog');
      assert.ok(pick.art.alt && pick.art.credit && pick.art.width > 0 && pick.art.height > 0);
    }
  }
});
