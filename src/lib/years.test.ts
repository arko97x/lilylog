import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isPast, isThisYear, pondFor, pondPath, yearFrom, yearsToOffer } from './years.ts';
import { embedSnippet, readmeSnippet } from './snippets.ts';

const on = '2026-12-15';

test('reads the year in an address, from 2008 to last year; this year is the last year', () => {
  assert.equal(yearFrom(undefined, on), undefined);
  assert.equal(yearFrom('', on), undefined);
  assert.equal(yearFrom('2024', on), 2024);
  assert.equal(yearFrom('2025', on), 2025);
  assert.equal(yearFrom('2026', on), undefined);
  assert.equal(isThisYear('2026', on), true);
  assert.equal(isThisYear('2025', on), false);
  for (const bad of ['2007', '2027', '24', '2024.5', 'abcd', '02024']) assert.equal(yearFrom(bad, on), null, bad);
});

test('a year that’s over is past; this one and the last year aren’t', () => {
  assert.equal(isPast(2025, on), true);
  assert.equal(isPast(2026, on), false);
  assert.equal(isPast(undefined, on), false);
});

test('offers the years that are over, and the one shown, newest first', () => {
  assert.deepEqual(yearsToOffer([2024, 2026, 2016, 2001], undefined, on), [2024, 2016]);
  assert.deepEqual(yearsToOffer([2026, 2025], 2019, on), [2025, 2019]);
  assert.deepEqual(yearsToOffer(undefined, undefined, on), []);
});

test('a year’s pond says its year; the last year’s says so', () => {
  const days = [{ date: '2024-03-04', count: 2 }];
  assert.equal(pondFor(days, 2024, on).span, '2024');
  assert.equal(pondFor(days, undefined, on).span, 'the last year');
  assert.equal(pondPath('octocat', 2024), 'octocat/2024');
  assert.equal(pondPath('octocat'), 'octocat');
});

test('snippets for a year point at that year’s pond', () => {
  const origin = 'https://lilylog.arccc.co';
  assert.equal(readmeSnippet(origin, 'octocat', 2024), `[![octocat’s 2024 pondtribution graph](${origin}/octocat/2024.svg)](${origin}/octocat/2024)`);
  assert.ok(embedSnippet(origin, 'octocat', 2024).endsWith('<lily-log user="octocat" year="2024"></lily-log>'));
  assert.ok(embedSnippet(origin, 'octocat').endsWith('<lily-log user="octocat"></lily-log>'));
});
