// The race combo shows TypingEngine.cleanWordStreak: one more for every word typed without a mistake.
import assert from 'node:assert/strict';
import { TypingEngine } from '../src/typingEngine.js';

const engine = new TypingEngine('red car fast lane');
engine.setActive(true);
const type = (text) => [...text].forEach((key) => engine.processKey(key, 1000));

type('red');
assert.equal(engine.cleanWordStreak, 0, 'an unfinished word does not count yet');
type(' ');
assert.equal(engine.cleanWordStreak, 1);
type('car ');
assert.equal(engine.cleanWordStreak, 2);

engine.processKey('x', 1000);
assert.equal(engine.cleanWordStreak, 0, 'a wrong key breaks the combo at once');
type('fast ');
assert.equal(engine.cleanWordStreak, 0, 'a corrected word does not count');
type('lane');
assert.equal(engine.cleanWordStreak, 1, 'the last word counts without a space after it');

engine.reset('new race');
assert.equal(engine.cleanWordStreak, 0);
console.log('PASSED: word combo');
