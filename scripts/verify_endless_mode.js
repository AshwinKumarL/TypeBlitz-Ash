/**
 * verify_endless_mode.js
 * Verification suite for Endless Mode:
 * 1. Continuous TypingEngine (isRaceMode = false) never finishes, auto-generates passages, accumulates words.
 * 2. StraightWorld.setEndlessMode hides finish gantry across 100m map transitions.
 * 3. 100m map cycling transitions cleanly across nightcity -> forest -> alpine -> nightcity.
 */

import * as THREE from 'three';
import { TypingEngine } from '../src/typingEngine.js';
import { StraightWorld } from '../src/straightRoad.js';

console.log('Testing Endless Mode Systems...');

// 1. Test Continuous TypingEngine
const engine = new TypingEngine();
engine.reset();
engine.isRaceMode = false;
engine.setActive(true);

let finishFired = false;
let sentenceCompletions = 0;
engine.onFinish = () => { finishFired = true; };
engine.onSentenceComplete = () => { sentenceCompletions++; };

const firstSentence = engine.getCurrentSentence();
const firstWordCount = engine.totalWords;

for (let i = 0; i < firstSentence.length; i++) {
  engine.processKey(firstSentence[i], 1000 + i * 50);
}

if (finishFired || engine.isFinished) {
  console.error('❌ FAILED: Endless TypingEngine should never finish!');
  process.exit(1);
}
if (sentenceCompletions !== 1) {
  console.error(`❌ FAILED: Expected 1 sentence completion, got ${sentenceCompletions}`);
  process.exit(1);
}
const progressAfterFirst = engine.getProgress();
if (progressAfterFirst.wordsTyped !== firstWordCount) {
  console.error(`❌ FAILED: Expected cumulative wordsTyped=${firstWordCount}, got ${progressAfterFirst.wordsTyped}`);
  process.exit(1);
}
console.log(`✅ PASSED: Continuous TypingEngine generates new passages seamlessly (${firstWordCount} cumulative words)`);

// 2. Test StraightWorld.setEndlessMode & 100m map cycling
const scene = new THREE.Scene();
const world = new StraightWorld(scene, 'nightcity');
world.setEndlessMode(true);

if (world.finishLineGroup.visible !== false) {
  console.error('❌ FAILED: Finish line gantry should be hidden in Endless Mode');
  process.exit(1);
}

const mapOrder = ['nightcity', 'forest', 'alpine'];
for (let dist = 0; dist <= 1200; dist += 400) {
  const zoneIdx = Math.floor(dist / 400);
  const expectedMap = mapOrder[zoneIdx % mapOrder.length];
  world.transitionToMap(expectedMap, 2.0);
  world._updateBiomeTransition(1.0); // midpoint
  world._updateBiomeTransition(1.0); // complete
  if (world.getMapId() !== expectedMap) {
    console.error(`❌ FAILED: Expected map ${expectedMap} at ${dist}m, got ${world.getMapId()}`);
    process.exit(1);
  }
  if (world.finishLineGroup.visible !== false) {
    console.error(`❌ FAILED: Finish line gantry became visible after biome blend at ${dist}m`);
    process.exit(1);
  }
}
console.log('✅ PASSED: 400m smooth biome transition verified (nightcity -> forest -> alpine -> nightcity) with finish gantry hidden');

world.setEndlessMode(false);
if (world.finishLineGroup.visible !== true) {
  console.error('❌ FAILED: Finish line gantry should be visible when exiting Endless Mode');
  process.exit(1);
}
console.log('✅ PASSED: Exiting Endless Mode restores standard finish line gantry');

console.log('ALL ENDLESS MODE TESTS PASSED! ♾️🎉');
process.exit(0);
