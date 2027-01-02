import { easyStorySegment } from './easyStories.js';
import { normalizePassage } from './normalizePassage.js';
// Version 2 uses lowercase, punctuation-free typing text.
export const STORY_VERSION = 2;
export const STORY_TITLE = 'The Meridian Run';
export const CHAPTERS = [
  ["The Last Signal", "At midnight, every dashboard in the garage lit up at once. Mara watched a silver route draw itself across a map that had been blank for thirty years. Beneath it, a message blinked twice. Find the lighthouse before the city wakes. She recognized the signature of her missing brother, and reached for the keys."],
  ["The Flooded Mile", "Rain hammered the windscreen as Mara left the city. The old coastal road had vanished under a sheet of water, but the reflective markers still glowed. A courier on a motorcycle waved her toward a narrow service lane. He knew her name. More troubling, he knew what was waiting at the lighthouse."],
  ["A Passenger", "The courier introduced himself as Ivo and climbed into the passenger seat with a battered case. Inside lay a brass compass whose needle pointed inland. When Mara asked about the lighthouse, he turned the compass over. A tiny clock was running backward. They had eleven minutes to reach the mountain tunnel."],
  ["Under the Mountain", "The tunnel swallowed the headlights. Halfway through, the radio filled with the sound of waves breaking on a beach. Then a familiar voice whispered a sequence of numbers. Ivo wrote them on his sleeve. Behind them, another engine entered the tunnel, its headlights flickering in the rearview mirror."],
  ["The Empty Station", "They pulled into an abandoned rail station and killed the engine. Across the platform, a vending machine hummed despite the broken power lines. Mara entered the numbers from the radio. A drawer slid open, revealing a photograph of her brother standing beside a car that had not yet been built."],
  ["The Glass Bridge", "Dawn broke over the valley as the car climbed onto a bridge of translucent glass. Far below, a freight train moved through the clouds. The compass spun and settled on the eastern shore. Ivo finally admitted that the case belonged to a network of drivers who kept impossible roads open."],
  ["The Other Coast", "Beyond the bridge, the sea appeared on the wrong side of the road. Mara slowed beside a weathered sign bearing a date sixty years in the future. A child in a yellow coat waved from the harbor. She handed Mara a folded note and asked whether the clock was still running."],
  ["A Minute Missing", "The note contained a drawing of the garage and a warning about the next minute. Mara counted the seconds as the road curved around the harbor. At sixty, the gulls froze in the air. Ivo opened the case, and the brass compass clicked into a second position."],
  ["The Hidden Grid", "Under the frozen sky, a new road unfolded between the warehouses. Its white lines shimmered like threads pulled from a loom. Mara followed them to a starting grid painted with seven empty boxes. In the last box sat her brother's car, its engine running and its doors wide open."],
  ["The Relay", "Her brother was nowhere to be seen. On the seat lay a radio and a stack of route cards, each marked with a different name. The radio crackled. He had left a message for every driver who reached the grid. The roads were failing, and the next relay needed a pilot."],
  ["First Light", "Mara took the radio and called the names on the cards. One by one, voices answered from deserts, forests, and sleeping cities. The compass stopped turning. For the first time that night, she understood the route. It was a map of people who had chosen to help each other."],
  ["The Meridian Gate", "At the lighthouse, the beam swept across an empty ocean. Mara parked beneath the tower and climbed its spiral stairs. The final dial waited beside a window full of stars. She turned it with the brass key from the case. Somewhere beyond the horizon, another road opened."],
  ["The Salt Sea", "The road beyond the gate crossed a white plain where the tide hung in the sky. A truck lay on its side beside a broken marker. Its driver offered them a thermos and a warning. Someone had been moving the mileposts. Mara noticed that every stolen post carried the same black fingerprint."],
  ["The Surveyor", "At the salt observatory, a woman in a patched flight jacket spread maps across the hood. She called herself the Surveyor. The missing markers were anchoring roads that should have closed years ago. If the network failed, everyone still driving those roads would vanish with them."],
  ["A Borrowed Engine", "Ivo found a spare engine in the observatory workshop, but its serial number matched the one in Mara's car. The two machines were the same object at different moments. She left the spare where it was. Outside, a low rumble told them the sky was beginning to fall."],
  ["The Cedar Relay", "They reached the cedar pass just as the first drops of seawater struck the glass. A line of drivers waited beneath the trees, each carrying a piece of a broken sign. Together they fitted the pieces into a new marker. The road steadied long enough for the convoy to cross."],
  ["The Message Inside", "At the next stop, the radio played a recording in her brother's voice. He had hidden a second compass in the harbor exchange. It could find the missing roads, but only if two drivers carried it in opposite directions. Mara looked at Ivo. He had already picked a route."],
  ["Two Bearings", "Mara followed the coast while Ivo took the inland tunnel. Their radios faded to a hiss. In the side mirror, she saw the lighthouse appear for an instant and disappear again. A needle moved inside the case. She pressed the transmit button and read its new bearing aloud."],
  ["The Harbor Exchange", "At sunset, the harbor cranes swung in perfect time with the waves. Ivo arrived carrying a compass that pointed directly at hers. Between the two needles, a narrow line of light crossed the water. They drove down the loading ramp, following it toward a ship with no name."],
  ["The Ship Without Time", "The ship's deck was broad enough for a road. Empty cars stood in rows beneath a canvas roof, their radios tuned to different years. Mara found her brother's handwriting on a window. He had written one word in the dust. Return. Then the ship began to move."],
  ["The Northern Switchyard", "The ship docked at a station buried in snow. Tracks ran away from the platform in every direction, and a signal box kept changing their numbers. Ivo spotted a familiar black fingerprint on the lever. The Surveyor had warned them about the markers. She had said nothing about the levers."],
  ["The Choice", "Mara held both compasses near the signal box. Their needles crossed, revealing a third route that led back to the garage. She could take it now, or keep the network open for the stranded drivers. She asked Ivo to call the relay. Every voice answered with the same choice."],
  ["The Open Road", "At dawn, the drivers reached the switchyard from all across the map. Each carried a marker recovered from the impossible roads. When they placed them in a circle, the compass stopped. A new message appeared on the radio. This time, her brother was asking for help from a road no map had ever held."]
];

// Fixed, index-addressable expedition episodes continue after the authored first season.
// Each episode starts where the previous one ends, including after a device change.
// Add future authored episodes at explicit unused indices here. Preserve all published indices.
const EXTRA_EPISODES = new Map([]);
const STOPS = ['the salt observatory', 'the glass viaduct', 'the cedar pass', 'the harbor exchange', 'the northern switchyard', 'the red canyon station', 'the moonlit reservoir'];
const EVENTS = [
  'A signal began repeating on the emergency band, three short notes followed by silence. Mara recognized the rhythm from the first night at the garage.',
  'A convoy of stranded drivers had left a trail of blue lamps along the verge. Ivo recorded their positions while Mara checked the compass.',
  'The road vanished from the map for eleven seconds. They followed the reflections in the roadside mirrors until the white lines returned.',
  'A courier handed them a sealed route card through the window. Its ink appeared only when the headlights swept across it.',
  'The radio carried a voice asking for a spare battery and a promise that the crossing would stay open until morning.',
  'A distant tower flashed a pattern of amber lights. Mara matched the pattern to the compass and found a safe way through the fog.'
];
function rawStorySegment(index) {
  if (!Number.isSafeInteger(index) || index < 0 || index > 1000000) throw new RangeError('Invalid story segment');
  if (EXTRA_EPISODES.has(index)) {
    const [title, text] = EXTRA_EPISODES.get(index);
    return { title, text };
  }
  if (index < CHAPTERS.length) return { title: CHAPTERS[index][0], text: CHAPTERS[index][1] };
  const n = index - CHAPTERS.length;
  const from = n === 0 ? 'the Meridian Gate' : STOPS[(n - 1) % STOPS.length];
  const to = STOPS[n % STOPS.length];
  const event = EVENTS[(n * 5 + Math.floor(n / STOPS.length)) % EVENTS.length];
  return {
    title: 'Expedition ' + (n + 1),
    text: 'The road from ' + from + ' opened just before dawn. Mara and Ivo set out for ' + to + ' with the brass compass between them. ' + event + ' By the time they reached the next marker, they had sent the coordinates to the relay. Another route was waiting beyond the bend.'
  };
}
export function storySegment(index) {
  const segment = rawStorySegment(index);
  return easyStorySegment('meridian', index, normalizePassage(segment.text).length);
}
// Translate a saved version 1 character offset into the normalized text.
export function upgradeCheckpoint(value) {
  if (!value || value.version !== 1 || !Number.isSafeInteger(value.segment) || value.segment < 0 || value.segment > 1000000) return value;
  const raw = rawStorySegment(value.segment).text;
  if (!Number.isInteger(value.charIndex) || value.charIndex < 0 || value.charIndex > raw.length) return value;
  const prefix = raw.slice(0, value.charIndex);
  const normalized = normalizePassage(raw);
  let offset = normalizePassage(prefix).length;
  if (prefix.endsWith(' ') && normalized[offset] === ' ') offset++;
  if (offset === normalized.length && value.segment < 1000000) {
    return { ...value, version: STORY_VERSION, segment: value.segment + 1, charIndex: 0 };
  }
  return { ...value, version: STORY_VERSION, charIndex: offset };
}
export function validCheckpoint(value) {
  if (!value || value.version !== STORY_VERSION || !Number.isSafeInteger(value.segment) || value.segment < 0 || value.segment > 1000000) return false;
  const length = storySegment(value.segment).text.length;
  return Number.isInteger(value.charIndex) && value.charIndex >= 0 && value.charIndex <= length
    && Number.isFinite(value.elapsedMs) && value.elapsedMs >= 0 && value.elapsedMs <= 1e12
    && Number.isSafeInteger(value.correctChars) && value.correctChars >= 0
    && Number.isSafeInteger(value.attempts) && value.attempts >= value.correctChars;
}
