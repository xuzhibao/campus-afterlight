// A local MCP client launches one disposable match per child process. The
// seat comes from host configuration; requests can never change it.
import {readFileSync} from 'node:fs';
import {createInterface} from 'node:readline';
import {MapLoader} from '../src/ember/core/map-loader.js';
import {SimEngine,FIXED_DT} from '../src/ember/core/sim-engine.js';
import {createMcpEndpoint} from '../src/ember/bridge/mcp-rpc.js';

const read=path=>JSON.parse(readFileSync(new URL('../public/'+path,import.meta.url)));
const dir='ember-campus/data/', config=read(dir+'maps/r277_south.json');
const factions=read(dir+'factions.json'), events=read(dir+'events.json');
const playerFactionId=process.argv[2]??config.mvp.defaultFactionId;
if (!Object.hasOwn(factions.factions,playerFactionId)) {
  console.error('未知阵营');
  process.exit(2);
}
const map=MapLoader.load(config,read(config.source.manifest),read(config.source.buildings),
  {factions,events,playerFactionId});
const sim=new SimEngine({map,seed:1,localRival:true});
const serve=createMcpEndpoint(sim,playerFactionId);
const timer=setInterval(()=>sim.step(FIXED_DT),FIXED_DT*1000);
const input=createInterface({input:process.stdin,crlfDelay:Infinity});
for await (const line of input) {
  const reply=serve(line);
  if (reply!==undefined) process.stdout.write(reply+'\n');
}
clearInterval(timer);
