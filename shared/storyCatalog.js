import { easyStorySegment } from './easyStories.js';
import { normalizePassage } from './normalizePassage.js';
import { storySegment, validCheckpoint } from './meridianStory.js';

export const STORY_CATALOG = [
  { id: 'meridian', title: 'The Meridian Run', genre: 'Mystery · Coastal', color: '#51ded7', icon: 'compass',
    description: 'Follow a vanished brother across impossible roads and a shifting coastline.' },
  { id: 'ember', title: 'Ember Circuit', genre: 'Adventure · Desert', color: '#ff9b54', icon: 'sun',
    description: 'Chase a stolen route through red canyons before the last desert relay burns out.' },
  { id: 'whiteout', title: 'Whiteout Express', genre: 'Survival · Arctic', color: '#83bbff', icon: 'snow',
    description: 'Carry a mysterious signal through a frozen pass as a polar storm closes in.' },
  { id: 'castle', title: 'Castle Run', genre: 'Adventure · River Kingdom', color: '#e9b569', icon: 'sun',
    description: 'Carry a brass key through the sleeping kingdom and wake its water wheels before dawn.' }
];
export const isStoryId = id => STORY_CATALOG.some(story => story.id === id);
export const getStory = id => STORY_CATALOG.find(story => story.id === id) || STORY_CATALOG[0];

// Published chapter indices are stable so saved character offsets remain valid.
const chapters = {
  ember: [
    ['The Red Horizon', 'At the edge of the salt flats, Lena found a race clock ticking inside an abandoned car. Its display counted down to sunset tomorrow. A note beneath the steering wheel named a canyon that had disappeared from every map. She took the clock and turned toward the mountains.'],
    ['Dust Relay', 'The road narrowed between walls of red stone. A rider with a silver helmet waited at the first relay and offered Lena a battery. He warned her that the clock was measuring sunlight rather than time. Behind them a plume of dust rose without a vehicle in sight.'],
    ['The Sun Engine', 'Inside the canyon a copper engine drove an enormous mirror. Each turn sent a beam toward a tower on the horizon. Lena fitted the battery into the console and watched a route appear across its cracked glass. The next mirror was moving in the wrong direction.'],
    ['Glass Pass', 'They crossed a bridge of volcanic glass while the sun set twice. The rider removed his helmet and showed Lena a burn shaped like the relay symbol. He had driven this route years ago. Somewhere ahead his younger self was still waiting for a signal.'],
    ['The Buried Grid', 'A storm uncovered the starting grid of an old desert race. Every lane led into a tunnel except one that climbed toward the stars. Lena followed the rising line and heard a crowd cheering beneath the sand. The clock stopped for the first time.'],
    ['Last Light', 'At the tower the mirrors aligned and lit the canyon from below. Lena could send the beam back to the starting grid or open a road beyond the ridge. She chose the ridge and called the stranded drivers on the radio. One by one their headlights answered.']
  ],
  whiteout: [
    ['Polar Call', 'A signal reached the mountain garage during the longest night of winter. It came from a research station that had closed before the maps were drawn. Nia loaded a heater and a radio into the rally car. Outside the snow had covered every road but one.'],
    ['Blue Ice', 'The road followed a frozen lake beneath the northern lights. A stranded mechanic waved from a snowcat and passed Nia a spare fuel cell. He said the ice was singing in the same rhythm as the signal. She listened and heard a second voice beneath it.'],
    ['Drift Station', 'At the station a kettle steamed in an empty kitchen. The logbook recorded arrivals for people who had not yet left home. Nia found her own name on the final page and a sketch of a shelter beyond the ridge. The storm began before she could close the book.'],
    ['The Split Pass', 'Wind pushed the car toward a fracture in the glacier. The mechanic guided Nia along a line of amber markers. One marker blinked twice and vanished into the snow. They stopped to set a new beacon and heard the station calling from below the ice.'],
    ['Aurora Relay', 'Inside the shelter a radio was powered by a wheel turning in the meltwater. Nia tuned it to the first signal and a map unfolded on the frosted window. The station was moving with the glacier. They had one clear hour to reach its exposed roof.'],
    ['Shelter Light', 'They reached the roof as the aurora faded. Beneath a hatch the researchers had left a transmitter and a table set for four. Nia sent a reply to the waiting voices. Across the valley a row of shelter lights came on and marked the next road.']
  ]
};
chapters.ember.push(
  ["The Ridge Road","The convoy climbed a road suspended above the canyon on iron pylons. At each bend a mirror turned to follow them. Lena noticed that the clock now counted up instead of down. The rider called it a promise that somebody had made to the desert."],
  ["A City Under Salt","Beyond the ridge lay a town preserved beneath a white crust. Its streets were lined with cars whose engines had become trees of copper wire. A girl in the town square asked Lena to bring back the rain machine before the next heat wave."],
  ["The Rain Machine","The machine was a truck with a turbine in its bed. It had been hidden inside a quarry where the walls held the cold of night. Lena found the truck and heard water moving through its pipes. Someone had removed the steering wheel."],
  ["The Copper Thief","The thief was waiting at a dry reservoir with the steering wheel balanced on his knee. He wanted the clock in exchange. Lena offered him a seat in the convoy instead. Together they fitted the wheel and followed the first cloud across the plain."],
  ["Thunder Relay","Rain struck the salt and turned the road into a sheet of silver. The truck could not climb the final hill alone. Every driver connected a tow line and the convoy pulled as one. At the summit the turbine began to spin against the wind."],
  ["A New Horizon","By morning the reservoir held a shallow lake and the town had returned to the surface. The girl drew a fresh route on the back of the old map. It led toward a mountain nobody had named. Lena wound the clock and took the road east."]
);
chapters.whiteout.push(
  ["Below the Roof","The transmitter led Nia to a ladder descending into the glacier. Below it the missing researchers had built a warm room around an ancient engine. They had enough food for a week but their only map showed a valley that no longer existed."],
  ["The Moving Valley","Nia spread the logbook beside a thermal chart and found the valley moving east with the ice. The researchers needed a route to the coast. She offered to lead them if they could carry the engine core. It was the source of the signal and their heat."],
  ["Three Beacons","The convoy set out under a sky the color of steel. Three beacons marked the safe crossing but the middle one had gone dark. The mechanic walked ahead with a spare battery. When the light returned it revealed a crevasse directly across the road."],
  ["The Long Crossing","They laid a steel ramp over the narrowest part of the crack. Nia drove across first and waited with a cable tied to the rear axle. The last snowcat slipped sideways on the ice. The cable held and the others pulled it onto solid ground."],
  ["The Quiet Coast","At the coast the storm lifted and revealed an abandoned harbor. A ship was frozen into the bay with its lights still on. Inside the wheelhouse they found a new radio message. Someone aboard had been listening to their beacon for thirty winters."],
  ["Morning Signal","The crew broke the ice around the ship while Nia carried the engine core to the harbor generator. The lights came on along the pier one by one. From the deck she could see a pale sunrise. A new signal was already waiting beyond the next headland."]
);
const routes = {
  ember: ['the copper mesa', 'the dry reservoir', 'the glass pass', 'the relay tower'],
  whiteout: ['the frozen lake', 'the northern shelter', 'the glacier pass', 'the aurora relay']
};
const events = {
  ember: ['A distant mirror flashed a warning across the ridge.', 'A convoy left spare batteries beside the marker.', 'The clock caught a second sunset in its glass.'],
  whiteout: ['A beacon pulsed through the blowing snow.', 'The radio caught a reply from a shelter ahead.', 'A fresh crack in the ice revealed a safer crossing.']
};
export function storySegmentFor(id, index) {
  if (!isStoryId(id) || !Number.isSafeInteger(index) || index < 0 || index > 1000000) throw new RangeError('Invalid story segment');
  if (id === 'meridian') return storySegment(index);
  if (id === 'castle') return easyStorySegment(id, index);
  const list = chapters[id];
  if (index < list.length) return easyStorySegment(id, index, normalizePassage(list[index][1]).length);
  const n = index - list.length, route = routes[id], event = events[id];
  const legacy = normalizePassage(
    'The next road led from ' + route[n % route.length] + ' toward ' + route[(n + 1) % route.length] +
    '. The drivers checked their supplies before crossing the open stretch. ' + event[n % event.length] +
    ' They sent the coordinates to the relay and followed the new bearing until another marker appeared.'
  );
  return easyStorySegment(id, index, legacy.length);
}
export function validStoryCheckpoint(id, value) {
  if (!isStoryId(id)) return false;
  if (value?.routeSeed !== undefined &&
      (typeof value.routeSeed !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(value.routeSeed))) return false;
  if (id === 'meridian') return validCheckpoint(value);
  if (id === 'castle' && value?.distanceM !== undefined && (!Number.isFinite(value.distanceM) || value.distanceM < 0 || value.distanceM > 1e10)) return false;
  if (!value || value.version !== 2 || !Number.isSafeInteger(value.segment) || value.segment < 0 || value.segment > 1000000) return false;
  return Number.isInteger(value.charIndex) && value.charIndex >= 0 && value.charIndex <= storySegmentFor(id, value.segment).text.length
    && Number.isFinite(value.elapsedMs) && value.elapsedMs >= 0 && value.elapsedMs <= 1e12
    && Number.isSafeInteger(value.correctChars) && value.correctChars >= 0
    && Number.isSafeInteger(value.attempts) && value.attempts >= value.correctChars;
}
