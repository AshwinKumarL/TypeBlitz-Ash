import assert from 'node:assert/strict';
import { TypingTestSession, consistency, licenceBest, licenceFor, paceTarget } from '../src/typingTestSession.js';
import { createWordStream } from '../shared/testWords.js';

const near = (actual, expected, label) => assert(Math.abs(actual - expected) < 0.01, `${label}: ${actual} vs ${expected}`);
const withWords = (words, durationSec = 10) => {
  const test = new TypingTestSession({ durationSec });
  words.forEach((word, i) => { test.words[i] = word; });
  return test;
};
const typeAll = (test, text, start = 1000, gap = 100) =>
  [...text].map((char, i) => test.type(char, start + i * gap));

// The clock starts on the first character, and only that test's duration counts.
{
  const test = withWords(['road', 'car']);
  assert.equal(test.type(' ', 500), null, 'A leading space does nothing');
  assert.equal(test.started, false);
  typeAll(test, 'road car ');
  assert.equal(test.startedAt, 1000);
  assert.equal(test.type('x', 11000), null, 'Keys at or after the end are ignored');
  const result = test.result();
  near(result.avgWpm, 9 / 5 * 6, 'Net WPM uses characters / 5 over the exact duration');
  near(result.rawWpm, result.avgWpm, 'Raw equals net on a perfect run');
  assert.equal(result.accuracy, 100);
  assert.equal(result.wordsTyped, 2);
  assert.equal(result.bestStreak, 2);
  assert.equal(result.timeline.length, 10);
}

// A wrong word earns nothing, but still costs accuracy and shows in raw speed.
{
  const test = withWords(['road', 'car']);
  typeAll(test, 'roxd car ');
  const result = test.result();
  near(result.avgWpm, 4 / 5 * 6, 'Only the correct word counts');
  near(result.rawWpm, 9 / 5 * 6, 'Raw counts every key');
  near(result.accuracy, 8 / 9 * 100, 'Accuracy');
  assert.deepEqual(result.missedKeys, [{ key: 'a', misses: 1 }]);
  assert.equal(result.wordsTyped, 1);
}

// Fixing a typo restores the WPM but not the accuracy or the clean streak.
{
  const test = withWords(['road', 'car']);
  typeAll(test, 'rox');
  assert(test.backspace(1400));
  typeAll(test, 'ad ', 1500);
  assert.equal(test.streak, 0);
  assert.equal(test.netChars, 5);
  near(test.accuracy(), 5 / 6 * 100, 'Accuracy keeps the corrected typo');
}

// Backspace reopens a wrong word, never a correct one.
{
  const test = withWords(['road', 'car', 'hill']);
  typeAll(test, 'road ');
  assert.equal(test.backspace(2000), false, 'A correct word is locked');
  typeAll(test, 'cat ', 2100);
  assert(test.backspace(2600));
  assert.equal(test.index, 1);
  assert(test.backspace(2700));
  typeAll(test, 'r ', 2800);
  assert.equal(test.correctWords, 2);
  assert.equal(test.netChars, 9);
  typeAll(test, 'hi', 3100);
  assert(test.backspace(3300, true));
  assert.equal(test.inputs[2], '', 'Ctrl+Backspace clears the word');
}

// Skipping ahead and mashing keys cannot raise the score.
{
  const test = withWords(['road', 'car']);
  typeAll(test, 'r c ');
  assert.equal(test.netChars, 0);
  typeAll(test, 'x'.repeat(40), 2000, 10);
  assert(test.inputs[2].length <= test.words[2].length + 8, 'Extra letters are capped');
}

// An idle test is a valid zero, and an idle tail lowers the average.
{
  const idle = new TypingTestSession({ durationSec: 10 }).result();
  assert.equal(idle.avgWpm, 0);
  const test = withWords(['road']);
  typeAll(test, 'road ');
  const { timeline } = test.result();
  assert(timeline[9].net < timeline[1].net);
}

near(consistency([60, 60, 60]), 100, 'Even speed is fully consistent');
assert(consistency([10, 90, 20, 100]) < consistency([50, 60, 55, 58]));

assert.equal(licenceFor(0).name, 'Rookie');
assert.equal(licenceFor(59.9).name, 'Club');
assert.equal(licenceFor(60).name, 'Pro');
assert.equal(licenceFor(300).next, null);
assert.equal(licenceBest({ 'standard-10': 150, 'pro-60': 62 }), 62, 'Sprints under 30s earn no licence');
assert.deepEqual(paceTarget({ 'standard-60': 62 }, 'standard', 60), { wpm: 62, label: 'Your best', isBest: true });
assert.equal(paceTarget({ 'standard-60': 62 }, 'pro', 60).wpm, 80);

for (const [level, allowed] of [['standard', /^[a-z]+$/], ['pro', /^[A-Za-z]+[.,?!]?$/], ['expert', /^[A-Za-z0-9]+[.,?!]?$/]]) {
  const next = createWordStream(level);
  let last = '';
  for (let i = 0; i < 3000; i++) {
    const word = next();
    assert.match(word, allowed);
    if (level === 'standard') assert.notEqual(word, last);
    last = word;
  }
}

console.log('Typing Test scoring verified.');
