import { normalizePassage } from './normalizePassage.js';

// Each episode is part of a fixed story. The later road scenes continue in order.
const scenes = {
  meridian: [
    'Mara saw a light blink on the map in her garage. It came from the old sea road. Her lost brother used that same light to call for help. She took her keys and drove into the rain.',
    'Water ran across the road near the sea. A man waved from a dry path by the trees. His name was Ivo and he knew her brother. He got in the car and showed her a small gold compass.',
    'The needle pointed away from the sea. It led them into a tunnel under the hill. A voice came over the radio and said three numbers. Ivo wrote them down as another car came into view.',
    'They stopped at an old train station. A box on the wall lit up when they entered the numbers. Inside was a photo of Mara and her brother. Behind them stood a bridge that did not yet exist.',
    'At dawn they found the glass bridge. Far below it a train moved through the clouds. Ivo told Mara that some roads opened only for people who knew the way. The compass turned toward a new coast.',
    'The sea was now on the wrong side of the road. A child in a yellow coat waved from the dock. She gave Mara a note from her brother. It said to watch the clock when the gulls stopped flying.',
    'The gulls hung still in the air. Mara saw a new road between the boat sheds. Ivo opened the box and the compass began to spin. They had to cross before the clock reached the next mark.',
    'A row of white lights led them past the sheds. At the last light they found a small car. A note on its seat said to take the long way home. Mara knew the writing at once.',
    'They followed the lights up a hill. An old man at the gate gave them a warm cup of tea. He had seen her brother on the road at night. He drew a path to the light house.',
    'Fog hid the light house until they reached the beach. A bell rang inside though no one stood there. Mara found a radio on the stair. Her brother spoke and asked her to keep the road open.',
    'Ivo held the door while Mara sent a reply. A light lit up across the bay. Then a second light came on farther down the coast. They packed the radio and went to meet the next driver.',
    'By noon the road led back to the garage. Her brother had left a new map on the desk. It showed a town beyond the hills. Mara filled the tank and asked Ivo to come along.'
  ],
  ember: [
    'Lena found a clock in a car at the edge of the sand. It showed the sun falling behind a red hill. A note named a road no one could find. She took the clock and drove east.',
    'The road ran between tall walls of red rock. A rider waited by a small shed. He gave Lena a fresh battery for the clock. He said the clock could tell when the sun would touch the hill.',
    'At the next bend a great mirror faced the sky. Its light fell on a tower far away. Lena put the battery in the clock. A line on the glass showed a path through the canyon.',
    'They crossed a dark glass bridge. The rider took off his hat and showed a mark on his face. He had been on this road long ago. He knew a safe place to wait when the wind rose.',
    'A storm blew the sand off an old road. Lines on the ground showed where cars once began a race. One line ran up the hill. Lena heard a crowd far under the sand and stopped to listen.',
    'At the tower the mirrors lit the ground from below. Lena could send the light back or up the hill. She chose the hill and called the other drivers. Their lights came on one by one.',
    'The road rose on tall posts above the canyon. Each mirror turned as the cars passed. The clock began to count up. The rider said someone had kept a promise to bring the light home.',
    'Beyond the hill a white town lay under the sand. A girl stood by a dry well. She asked Lena to find the truck that could bring rain. The clock pointed toward a deep hole in the rock.',
    'The truck stood in the shade of the rock. Water ran through its pipes but the wheel was gone. Lena saw tracks in the dust. She and the rider followed them to an empty lake.',
    'A young man sat by the lake with the wheel. He wanted the clock in exchange. Lena asked him to ride with them instead. He put the wheel back and turned the truck toward town.',
    'Rain hit the road and filled the dry lake. The truck could not climb the last hill alone. The drivers tied their cars to it and pulled. At the top a big wheel began to turn.',
    'By morning the lake had come back. The girl drew a road on the back of the map. It led to a hill with no name. Lena wound the clock and drove east with her new friends.'
  ],
  neon: [
    'Jin got a call from a street that was gone from the city map. The voice on the radio sounded like his own. He turned off the car guide. Then he followed the violet lights under the train tracks.',
    'Every light turned green at once. Vale the mechanic opened a side gate. She gave Jin a small drive full of city maps. The first map showed his car leaving the city with no one beside him.',
    'The glass towers made each street look the same. Jin found one red light that did not match its copy. Vale told him to turn there. A small box was sending the names of lost drivers.',
    'Rain hid the lines on the road. Jin put the drive in the box and saw many paths fold into one. The city had kept a memory it could not let go. Vale knew the name of the person who made it.',
    'The tunnel ran under the old computer hall. Tiny lights moved when cars turned above. Jin pulled out the drive but the lights stayed on. A voice asked which city he wanted to keep.',
    'At the bridge Jin sent the lost paths back to the drivers. The towers changed shape in the dawn. Vale pointed to a road beyond the city. A new name flashed on the radio.',
    'A woman named Echo waited at a shut train stop. Her bag held old street signs. She said the city once let drivers pick their own roads. Now it even picked the dreams they saw at night.',
    'Vale opened the mail room with a bent wire. Paper notes filled every shelf. Echo found one dated tomorrow. Outside a train rolled in on tracks that had been gone for years.',
    'They put the bag on the train and drove beside it. The train stopped between two towers. Its doors opened on a city where all the clocks stood still. Jin saw a way to start them again.',
    'Jin had one minute to plug in the drive. Vale counted the lights as Echo laid down the street signs. Each sign brought back a turn in the road. The last one pointed through the glass.',
    'The car went through the glass without a sound. Inside the tunnel Jin saw his father holding a map. It showed a way out the city had never saved. He followed it with both hands on the wheel.',
    'At dawn they reached the edge of the city. Jin kept the wheel in his own hands. A voice from another town asked for help. This time he gave directions and waited for a reply.'
  ],
  whiteout: [
    'A call came over the radio in the mountain garage. It came from a station shut for many years. Nia put a heater and a radio in her car. Snow had covered every road but one.',
    'The road ran beside a frozen lake. A mechanic waved from a snow truck and gave Nia a spare battery. He said the ice made the same sound as the call. She heard a second voice under it.',
    'At the station a pot of tea still gave off steam. No one was in the kitchen. Nia found her name in a book of people who had yet to arrive. A drawing showed a hut past the hill.',
    'Wind pushed the car toward a crack in the ice. The mechanic led Nia past a line of gold lights. One light blinked twice and went dark. They set a new light and heard a call from under the ice.',
    'Inside the hut a water wheel gave power to the radio. Nia tuned it to the first call. A map appeared on the cold window. They had one clear hour to reach the roof of the station.',
    'They reached the roof as the green lights left the sky. Under a door the team had left a radio and a table for four. Nia sent a reply. Lights came on across the valley.',
    'A ladder led down through the ice. The lost team had made a warm room around an old engine. They had food for a week. Their map showed a valley that was no longer there.',
    'Nia laid the map on the table. The valley had moved east with the ice. The team needed a road to the coast. She asked them to bring the engine that gave the room its heat.',
    'The cars set out under a gray sky. Three lights marked the safe way but the middle light was out. The mechanic took a battery to it. When it lit up they saw a deep crack in the road.',
    'They laid a steel ramp across the crack. Nia drove over first and tied a rope to her car. The last truck slid on the ice. The rope held and the team pulled it to safe ground.',
    'At the coast the wind fell quiet. A ship lay in the frozen bay with its lights on. Inside they found a radio call sent many years ago. Someone on the ship had heard them coming.',
    'The crew broke the ice around the ship. Nia took the engine to the power room on the dock. Lights came on along the pier. A new call waited beyond the next hill.'
  ]
};
const roadScenes = [
  'A light blinked at the next turn. They stopped to check the map and called the crew.',
  'A driver waited by the road with a spare tire. They shared some food and set off again.',
  'A small bridge crossed the water. They went over it one at a time and met on the far side.',
  'The wind picked up near the hill. They found a place to rest and waited for the sky to clear.',
  'The radio picked up a call from the next town. They sent back a short note and followed the road.',
  'A gate stood at the end of the road. A friend opened it and showed them a new way through.'
];
export function easyStorySegment(id, index, minimumLength = 0) {
  const list = scenes[id];
  const n = index - list.length;
  let text = n < 0 ? list[index] : list[(n * 5 + Math.floor(n / list.length)) % list.length].split('. ')[0] + '. ' + roadScenes[n % roadScenes.length];
  let result = normalizePassage(text);
  // Keep old checkpoint offsets valid even when the new chapter uses shorter words.
  for (let i = 0; result.length < minimumLength; i++) {
    text += ' ' + roadScenes[(index + i) % roadScenes.length];
    result = normalizePassage(text);
  }
  return { title: n < 0 ? 'Chapter ' + (index + 1) : 'Road ' + (n + 1), text: result };
}
