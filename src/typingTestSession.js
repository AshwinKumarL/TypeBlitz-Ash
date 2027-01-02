import { createWordStream } from '../shared/testWords.js';

// Scoring for the Typing Test. Times are in ms on the performance.now() clock.
//
//   WPM          characters in correctly typed words (with their spaces) / 5 / minutes
//   Raw WPM      every character key pressed / 5 / minutes
//   Accuracy     correct key presses / all character key presses; fixing a typo does not undo it
//   Consistency  how even the per-second raw speed was, 0-100
const WORDS_AHEAD = 60;
const MAX_EXTRA = 8;

const perMinute = (chars, seconds) => (seconds > 0 ? chars / 5 / (seconds / 60) : 0);

export class TypingTestSession {
  constructor({ durationSec = 60, level = 'standard', random = Math.random } = {}) {
    this.durationSec = durationSec;
    this.level = level;
    this.nextWord = createWordStream(level, random);
    this.words = [];      // target words
    this.inputs = [''];   // what was typed for each word
    this.index = 0;
    this.startedAt = null;
    this.correctKeys = 0;
    this.totalKeys = 0;
    this.lockedChars = 0; // characters from finished, correct words
    this.correctWords = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.wordHadError = false;
    this.rawPerSecond = [];
    this.correctPerSecond = [];
    this.errorsPerSecond = [];
    this.netAtSecond = [];
    this.missedKeys = new Map();
    this._fill();
  }

  get started() { return this.startedAt !== null; }

  elapsedSec(now) {
    if (!this.started) return 0;
    return Math.min(this.durationSec, Math.max(0, (now - this.startedAt) / 1000));
  }

  isOver(now) { return this.started && now - this.startedAt >= this.durationSec * 1000; }

  // Characters that count towards WPM so far, including the correct start of the current word.
  get netChars() {
    const target = this.words[this.index];
    const input = this.inputs[this.index];
    let prefix = 0;
    while (prefix < input.length && input[prefix] === target[prefix]) prefix++;
    return this.lockedChars + prefix;
  }

  netWpm(now) { return perMinute(this.netChars, this.elapsedSec(now)); }

  accuracy() { return this.totalKeys ? (this.correctKeys / this.totalKeys) * 100 : 100; }

  // Record the running WPM for every whole second that has passed.
  sample(now) {
    const seconds = Math.floor(this.elapsedSec(now));
    while (this.netAtSecond.length < seconds) {
      this.netAtSecond.push(perMinute(this.netChars, this.netAtSecond.length + 1));
    }
  }

  // Types one character. Returns null when the key has no effect.
  type(char, now) {
    if (this.isOver(now)) return null;
    const target = this.words[this.index];
    const input = this.inputs[this.index];
    if (char === ' ' && !input) return null;
    if (char !== ' ' && input.length >= target.length + MAX_EXTRA) return null;

    if (!this.started) this.startedAt = now;
    this.sample(now);

    const expected = input.length < target.length ? target[input.length] : ' ';
    const correct = char === expected;
    this._count(correct, expected, now);

    if (char !== ' ') {
      this.inputs[this.index] = input + char;
      return { correct, wordDone: false };
    }

    const clean = input === target && !this.wordHadError;
    if (input === target) {
      this.lockedChars += target.length + 1;
      this.correctWords++;
    }
    this.streak = clean ? this.streak + 1 : 0;
    this.bestStreak = Math.max(this.bestStreak, this.streak);
    this.wordHadError = false;
    this.index++;
    this.inputs[this.index] = '';
    this._fill();
    return { correct, wordDone: true, clean };
  }

  // Removes one character, or the whole word. Steps back into the previous word if it was wrong.
  backspace(now, wholeWord = false) {
    if (!this.started || this.isOver(now)) return false;
    this.sample(now);
    if (!this.inputs[this.index]) {
      if (this.index === 0 || this.inputs[this.index - 1] === this.words[this.index - 1]) return false;
      this.inputs.pop();
      this.index--;
      this.wordHadError = true;
      if (!wholeWord) return true;
    }
    this.inputs[this.index] = wholeWord ? '' : this.inputs[this.index].slice(0, -1);
    return true;
  }

  result() {
    const end = this.started ? this.startedAt + this.durationSec * 1000 : 0;
    this.sample(end);
    const raw = Array.from({ length: this.durationSec }, (_, s) => perMinute(this.rawPerSecond[s] || 0, 1));
    const avgWpm = this.netWpm(end);
    return {
      level: this.level,
      durationSec: this.durationSec,
      avgWpm,
      peakWpm: Math.max(avgWpm, this._bestWindow(5)),
      rawWpm: perMinute(this.totalKeys, this.durationSec),
      accuracy: this.accuracy(),
      consistency: consistency(raw),
      wordsTyped: this.correctWords,
      bestStreak: this.bestStreak,
      correctKeys: this.correctKeys,
      wrongKeys: this.totalKeys - this.correctKeys,
      missedKeys: [...this.missedKeys].map(([key, misses]) => ({ key, misses }))
        .sort((a, b) => b.misses - a.misses).slice(0, 6),
      timeline: this.netAtSecond.map((net, s) => ({ net, raw: raw[s], errors: this.errorsPerSecond[s] || 0 })),
    };
  }

  _count(correct, expected, now) {
    const second = Math.min(this.durationSec - 1, Math.floor(this.elapsedSec(now)));
    const bump = list => { list[second] = (list[second] || 0) + 1; };
    this.totalKeys++;
    bump(this.rawPerSecond);
    if (correct) {
      this.correctKeys++;
      bump(this.correctPerSecond);
    } else {
      this.wordHadError = true;
      this.streak = 0;
      bump(this.errorsPerSecond);
      this.missedKeys.set(expected, (this.missedKeys.get(expected) || 0) + 1);
    }
  }

  _bestWindow(seconds) {
    let best = 0;
    for (let start = 0; start + seconds <= this.durationSec; start++) {
      let chars = 0;
      for (let s = start; s < start + seconds; s++) chars += this.correctPerSecond[s] || 0;
      best = Math.max(best, perMinute(chars, seconds));
    }
    return best;
  }

  _fill() {
    while (this.words.length < this.index + WORDS_AHEAD) this.words.push(this.nextWord());
  }
}

export function consistency(values) {
  const mean = values.reduce((sum, v) => sum + v, 0) / (values.length || 1);
  if (!mean) return 0;
  const sd = Math.sqrt(values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length);
  const cv = sd / mean;
  return 100 * (1 - Math.tanh(cv + cv ** 3 / 3 + cv ** 5 / 5));
}

// Licences are earned on tests of 30 seconds or more; shorter sprints flatter the result.
export const LICENCE_MIN_SECONDS = 30;
export const LICENCES = [
  { name: 'Rookie', wpm: 0, color: '#a9b8c3' },
  { name: 'Street', wpm: 25, color: '#7fd1a5' },
  { name: 'Club', wpm: 40, color: '#5fd0e0' },
  { name: 'Pro', wpm: 60, color: '#7fa8ff' },
  { name: 'Elite', wpm: 80, color: '#c79bff' },
  { name: 'Apex', wpm: 100, color: '#ff9f5a' },
  { name: 'Legend', wpm: 120, color: '#ffd24d' },
];

export function licenceFor(wpm) {
  const rank = LICENCES.findLastIndex(licence => wpm >= licence.wpm);
  const index = Math.max(0, rank);
  return { ...LICENCES[index], index, next: LICENCES[index + 1] || null };
}

export const bestKey = (level, durationSec) => `${level}-${durationSec}`;

// The pace to chase: your best for this exact test, or the next licence if you have none yet.
export function paceTarget(bests, level, durationSec) {
  const best = bests[bestKey(level, durationSec)];
  if (best > 0) return { wpm: best, label: 'Your best', isBest: true };
  const { next } = licenceFor(licenceBest(bests));
  return next
    ? { wpm: next.wpm, label: `${next.name} pace`, isBest: false }
    : { wpm: LICENCES.at(-1).wpm, label: 'Legend pace', isBest: false };
}

export function licenceBest(bests) {
  return Math.max(0, ...Object.entries(bests)
    .filter(([key]) => Number(key.split('-')[1]) >= LICENCE_MIN_SECONDS)
    .map(([, wpm]) => Number(wpm) || 0));
}
