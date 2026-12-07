import test from 'node:test';
import assert from 'node:assert/strict';
import { backupPuzzleForDate } from '../../src/lib/tools/daily-backup.ts';
import { MAX_GUESSES, isCorrectGuess, utcDateKey } from '../../src/lib/tools/daily.ts';

const start = Date.UTC(2026, 11, 7);
const dates = (length: number) => Array.from({ length }, (_, index) => utcDateKey(start + (index * 86_400_000)));

test('the date with no stored puzzle gets a playable, stable backup', () => {
  const date = '2026-12-07';
  const puzzle = backupPuzzleForDate(date);
  assert.ok(puzzle);
  assert.deepEqual(backupPuzzleForDate(date), puzzle);
  assert.equal(puzzle.answer.slug, 'mob-psycho-100');
  assert.match(puzzle.clues[0], /^A TV series that premiered in Summer 2016\./);
  assert.equal(puzzle.clues.length, MAX_GUESSES);
  assert.equal(isCorrectGuess(puzzle.answer.slug, 'anything', puzzle.answer), true);
  assert.equal(isCorrectGuess('elsewhere', 'not the answer', puzzle.answer), false);
});

test('the 61-day backup rotation never repeats within the first full cycle', () => {
  const puzzles = dates(62).map(backupPuzzleForDate);
  assert.equal(new Set(puzzles.slice(0, 61).map(puzzle => puzzle?.answer.slug)).size, 61);
  assert.equal(puzzles[0]?.answer.slug, puzzles[61]?.answer.slug);
  for (const puzzle of puzzles) {
    assert.ok(puzzle?.clues.every(clue => clue.length > 0));
    assert.ok(puzzle?.answer.title);
  }
});

test('the backup does not backfill past days or normalize invalid dates', () => {
  assert.equal(backupPuzzleForDate('2026-12-06'), null);
  assert.equal(backupPuzzleForDate('2027-02-30'), null);
  assert.equal(backupPuzzleForDate('not a date'), null);
  assert.ok(backupPuzzleForDate('2030-01-01'));
});
