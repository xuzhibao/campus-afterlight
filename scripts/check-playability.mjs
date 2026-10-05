import {readFileSync,writeFileSync} from 'node:fs';
import {GameSimulation} from '../src/simulation.js';
import {createWorldData} from '../src/world-data.js';
const map=createWorldData(JSON.parse(readFileSync('public/assets/campus-meta.json','utf8')));
const runs=[];
for(const seed of [20261002,11,23,41,67,101]){
  const game=new GameSimulation({...map,seed});game.start();game.toggleAuto();
  const actions={dash:0,trapPlaced:0,trapTriggered:0};
  for(let i=0;i<5000&&!['won','dead'].includes(game.state.phase);i++){
    game.update(.1);for(const event of game.consumeEvents())if(event.type in actions)actions[event.type]++;
  }
  const s=game.state;runs.push({seed,result:s.phase,time:Math.round(s.time),kills:s.kills,level:s.level,explored:s.explored,destroyed:s.destroyed,missions:s.missions,...actions});
}
writeFileSync('output/iteration-03-balance.json',JSON.stringify(runs,null,2));
console.log(JSON.stringify(runs));
