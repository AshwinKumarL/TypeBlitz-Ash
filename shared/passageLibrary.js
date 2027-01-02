export const QUICK_MATCH_WORD_COUNT = 60;
import { normalizePassage } from './normalizePassage.js';
const SENTENCES = [
  'The sun rose over the quiet road.', 'A red car waited near the gate.',
  'The driver checked the mirror.', 'Rain fell on the empty track.',
  'A green light flashed ahead.', 'The team packed its tools.',
  'Wind moved through the trees.', 'The radio played a soft tune.',
  'A bright moon lit the bay.', 'The wheels rolled over the bridge.',
  'The mechanic opened the door.', 'A warm breeze crossed the field.',
  'The car slowed near the hill.', 'A small town lay by the lake.',
  'The road turned left at the tree.', 'The crew waved from the side.',
  'A blue flag flew over the gate.', 'The driver took a deep breath.',
  'The lights came on at dawn.', 'A boat moved across the bay.',
  'The team stood under the roof.', 'The road ran past the old farm.',
  'A light rain hit the glass.', 'The car passed a row of trees.',
  'A friend waved from the bridge.', 'The moon hid behind the clouds.',
  'The driver kept both hands on the wheel.', 'The road rose up the hill.',
  'A yellow light showed the way.', 'The gate swung open for the car.',
  'The wind blew sand across the road.', 'A truck waited by the low wall.',
  'Snow fell on the road ahead.', 'The hills shone in the morning sun.',
  'The driver waved to the crew.', 'A bird flew over the lake.',
  'The car rolled into the town.', 'The crew put fuel in the tank.',
  'The road bent around the lake.', 'A bell rang at the old gate.',
  'The sun broke through the clouds.', 'The driver read the road sign.',
  'The bridge led to the far shore.', 'A warm light shone in the house.',
  'The team took a short break.', 'The road was clear after the rain.',
  'A white car came around the bend.', 'The hills rose on both sides.'
];
function shuffled(items, random) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
export function makePassage({ difficulty = 'easy', targetWords = 85, random = Math.random } = {}) {
  let pool = shuffled(SENTENCES, random);
  const selected = [];
  let words = 0;
  while (words < targetWords) {
    if (!pool.length) pool = shuffled(SENTENCES, random);
    const sentence = pool.pop();
    selected.push(sentence);
    words += sentence.split(/\s+/).length;
  }
  return normalizePassage(selected.join(' '));
}
// Solo races use exactly 60 easy words.
export function makeSoloPassage(random = Math.random) {
  return makePassage({ targetWords: 65, random }).split(' ').slice(0, 60).join(' ');
}
export function makeQuickMatchPassage(random = Math.random) {
  return makeSoloPassage(random);
}
export function makeQuickMatchTimeTrialPassage(random = Math.random) {
  return makePassage({ targetWords: 500, random });
}
