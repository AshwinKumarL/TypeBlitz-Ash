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
  medium: [
    'The car slowed down as the road curved toward the bay.',
    'The crew checked the tires before the next practice lap.',
    'Past the bridge, the road split into two wide lanes.',
    'A green flag from the crew sent the cars on track.',
    'The bright headlights lit up the walls of the tunnel.',
    'When the storm cleared, the team took the safe route.',
    'The driver opened the map and pointed to the coast.',
    'Each clean turn brought the cars closer to the end.',
    'The station clock stopped just as the last car rolled in.',
    'A small side road led around the quiet town square.',
    'The engine stayed cool during the long climb uphill.',
    'Their first run ended early, but the next lap was fast.'
  ],
  hard: [
    'The tires lost a bit of grip near the sharp bend.',
    'Even in strong wind, the driver kept the car straight.',
    'Early in the morning, the crew called all the cars back.',
    'The race car had a spare fan hidden under the hood.',
    'A delay in the lap timer pushed back the final score.',
    'The east gate was closed briefly and opened after a check.',
    'Smooth speed through the turn gave the driver a clear lead.',
    'The team picked the flat road instead of the steep hill.',
    'A blinking dash light warned of a weak rear brake lamp.',
    'The new tune made the ride steady and quick off the line.',
    'When heavy fog rolled in, the crew paused the next run.',
    'The team saved the notes so they could race well later.'
  ]
};
function shuffled(items, random) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
export function makePassage({ difficulty = 'balanced', targetWords = 85, random = Math.random } = {}) {
  const levels = difficulty === 'balanced' ? ['easy', 'easy', 'medium']
    : difficulty === 'solo' ? ['easy', 'easy', 'medium'] : [difficulty];
  if (!levels.every(level => SENTENCES[level])) throw new Error('Unknown difficulty');
  const pools = Object.fromEntries(Object.entries(SENTENCES).map(([key, list]) => [key, shuffled(list, random)]));
  const selected = [];
  let words = 0;
  while (words < targetWords) {
    const level = levels[selected.length % levels.length];
    if (!pools[level].length) pools[level] = shuffled(SENTENCES[level], random);
    const sentence = pools[level].pop();
    selected.push(sentence);
    words += sentence.split(/\s+/).length;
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
