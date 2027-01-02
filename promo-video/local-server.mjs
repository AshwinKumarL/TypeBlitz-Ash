import { mock } from 'node:test';
import { createAppServer } from '../server/index.js';

const app = createAppServer({port:5322, queueWaitSeconds:1});
await new Promise(resolve => app.server.listen(5322, '127.0.0.1', resolve));
mock.timers.enable({apis:['Date','setInterval','setTimeout']});
process.on('message', ({ms,map}) => {
  const manager = app.roomManager;
  if (map) manager.mapQueueIndex = manager.mapQueue.indexOf(map);
  mock.timers.tick(ms);
  const room = [...manager.rooms.values()].find(room => room.status==='WAITING');
  process.send({code:room?.privateCode});
});
process.send('ready');
