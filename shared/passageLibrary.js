import { normalizePassage } from './normalizePassage.js';
const SENTENCES = {
  easy: [
    'The sun rose over the quiet road.',
    'A red car waited near the gate.',
    'The driver checked the mirror.',
    'Rain fell on the empty track.',
    'A green light flashed ahead.',
    'The team packed its tools.',
    'Wind moved through the trees.',
    'The radio played a soft tune.',
    'A bright moon lit the bay.',
    'The wheels rolled over the bridge.',
    'The mechanic opened the door.',
    'A warm breeze crossed the field.'
  ],

};
function shuffled(items, random) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
export function makePassage({ difficulty = 'easy', targetWords = 85, random = Math.random } = {}) {
  // Older callers may still send a difficulty. Every mode uses the easy pool.
  let pool = shuffled(SENTENCES.easy, random);
  const selected = [];
  let words = 0;
  while (words < targetWords) {
    if (!pool.length) pool = shuffled(SENTENCES.easy, random);
    const sentence = pool.pop();
    selected.push(sentence);
    words += sentence.split(/s+/).length;
  }
  return normalizePassage(selected.join(' '));
}

// Connected, beginner-friendly 60-word passages for the public online queue.
export const QUICK_MATCH_WORD_COUNT = 60;
const QUICK_PASSAGES = [
  "The sun rose over the quiet road. A red car waited near the gate while the driver checked the mirrors. Across the track a mechanic waved to the crew. The engine settled into a steady rhythm. When the green light appeared the driver eased forward and followed the road toward the bridge where the checkpoint waited in the morning light.",
  "Rain fell on the empty track as the team packed its tools. A breeze crossed the field and cleared the mist above the road. The driver watched the wheels roll over the stone bridge. Beyond the trees a small town came into view. The crew sent a signal from the gate and the car continued toward the open road ahead.",
  "The moon lit the bay while the radio played a tune. The mechanic opened the door and checked the lights. Along the coast the road curved between the water and the hills. The driver slowed for a bend before passing the lighthouse. A signal from the crew confirmed that the checkpoint was clear and the journey continued through the night.",
  "Wind moved through the trees as a car reached the hill. The driver slowed at the bend and looked toward the valley. A marshal stood beside the road with a yellow flag. After a pause the marshal waved the car forward. The road led back to the town where the team waited near the garage with the set of maps.",
];
export function makeQuickMatchPassage(random = Math.random) {
  return normalizePassage(QUICK_PASSAGES[Math.min(QUICK_PASSAGES.length - 1, Math.floor(random() * QUICK_PASSAGES.length))]);
}

// A shared, sufficiently long passage keeps the public time trial running
// for the entire minute, including at the server's maximum accepted pace.
export function makeQuickMatchTimeTrialPassage(random = Math.random) {
  return normalizePassage(makeQuickMatchPassage(random) + ' ' +
    makePassage({ difficulty: 'easy', targetWords: 500, random }));
}
