/**
 * shared/raceConfig.js
 * Shared pure-JS constants, car metadata, realistic racer aliases, and passage generator
 * used by both the Node.js matchmaking server and the browser Three.js client.
 */

export const LANE_CENTERS = [-4.8, 0.0, 4.8, 9.2];
export const FINISH_LINE_Z = 1250.0;
export const MATCH_SIZE = 4;
export const QUEUE_WAIT_SECONDS = 8;
export const TYPING_TEST_DURATIONS = [10, 30, 60, 120, 300];

export const RANDOM_WORD_POOL = [
  'car', 'fast', 'run', 'go', 'race', 'red', 'hot', 'win', 'top', 'blue',
  'fly', 'road', 'key', 'gear', 'shift', 'gas', 'rev', 'fuel', 'dash', 'push',
  'turn', 'lap', 'spin', 'track', 'tire', 'drift', 'apex', 'flow', 'line', 'move',
  'cool', 'beat', 'lead', 'pace', 'ride', 'neon', 'gold', 'burn', 'jump', 'play',
  'easy', 'good', 'open', 'wide', 'fine', 'best', 'quick', 'fire', 'spark', 'blaze',
  'zoom', 'rush', 'boost', 'turbo', 'speed', 'drive', 'swift', 'clean', 'power', 'motor',
  'grip', 'pass', 'high', 'flash', 'star', 'tap', 'roll', 'time', 'air', 'fan',
  'bold', 'safe', 'rank', 'glow', 'beam', 'wind', 'lane', 'flag'
];

export function generateRandomPassage(wordCount = 55) {
  const chosen = [];
  let lastWord = '';
  for (let i = 0; i < wordCount; i++) {
    let word;
    do {
      word = RANDOM_WORD_POOL[Math.floor(Math.random() * RANDOM_WORD_POOL.length)];
    } while (word === lastWord && RANDOM_WORD_POOL.length > 1);
    chosen.push(word);
    lastWord = word;
  }
  return chosen.join(' ');
}

export const PAINT_PALETTE = [
  { name: 'Crimson', hex: 0xdc2626 },
  { name: 'Cobalt', hex: 0x2563eb },
  { name: 'Amber', hex: 0xf59e0b },
  { name: 'Emerald', hex: 0x10b981 },
  { name: 'Magenta', hex: 0xdb2777 },
  { name: 'Cyan', hex: 0x06b6d4 },
  { name: 'Silver', hex: 0x94a3b8 },
  { name: 'Stealth', hex: 0x1e293b },
];

export const CAR_SUMMARY_LIST = [
  { id: 'race-car', name: 'Formula GTR', category: 'GT Race Car', defaultColor: 0xdc2626 },
  { id: 'sports-car', name: 'Apex Velocity GT', category: 'Sports Coupe', defaultColor: 0x2563eb },
  { id: 'rally-car', name: 'Turbo Rally RS', category: 'Rally Hatchback', defaultColor: 0xf59e0b },
  { id: 'police-car', name: 'Interceptor Patrol', category: 'Police Cruiser', defaultColor: 0x1e293b },
  { id: 'taxi', name: 'Metro Yellow Cab', category: 'City Taxi', defaultColor: 0xeab308 },
  { id: 'sedan', name: 'Silver Phantom', category: 'Executive Sedan', defaultColor: 0x94a3b8 },
  { id: 'hatchback', name: 'Sprint City Hatch', category: 'City Hatchback', defaultColor: 0x10b981 },
  { id: 'suv', name: 'Titan Offroad SUV', category: 'Performance SUV', defaultColor: 0x8b5cf6 },
  { id: 'pickup-truck', name: 'Ironclad Pickup', category: 'Pickup Truck', defaultColor: 0xc2410c },
  { id: 'delivery-van', name: 'Express Speed Van', category: 'Delivery Van', defaultColor: 0x0284c7 },
  { id: 'box-truck', name: 'Freight Hauler 500', category: 'Commercial Truck', defaultColor: 0x475569 },
  { id: 'city-bus', name: 'Apex Rapid Bus', category: 'Transit Bus', defaultColor: 0x059669 },
];

// Realistic player handles used for silent backfill (never labeled as bots)
export const RACER_ALIAS_POOL = [
  'Alex_99', 'MinaTypist', 'VelocityK', 'DriftKing', 'Nova_X',
  'JadenR', 'Samira', 'LeoType', 'KaiSpeed', 'Elena_GT',
  'MarcusV', 'ZoeKeys', 'TobyApex', 'Nadia_R', 'OwenShift',
  'ChloeTurbo', 'Devon94', 'RinaDash', 'MateoFX', 'Sienna_K'
];
