import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {CROSSCOURTS as reg,COURT_STONES as stones} from '../src/ember/tiled-dorm-crosscourt-registration.js';
import {makeDormCrosscourts,CROSSCOURT_ART} from '../src/ember/tiled-look-dorm-crosscourts.js';
import {isDormCrosscourtOccupiedPixel as occupied,CROSSCOURT_OCCUPIED_ROWS} from '../src/ember/tiled-dorm-crosscourt-mask.js';
import {worldFromPixel,pixelFromWorld,tiledNavClass,prepareTiledWorld} from '../src/ember/tiled-campus.js';
const dir=new URL('../public/ember-campus/tiled-r277/',import.meta.url), read=name=>JSON.parse(readFileSync(new URL(name,dir)));
const source=read('r277-world.json'),world=prepareTiledWorld(source,read('buildings.json'),read('game-bindings.json'));
const gridHash=createHash('sha256').update(Uint8Array.from(world.nav.grid)).digest('hex');
test('crosscourts retain layer-1 native stone bands, hidden roof overlap and original WALK/BLOCK registration',()=>{
 assert.equal(reg.sourceTmx,source.sourceTmxSha256);assert.equal(reg.northRgb,source.northReferenceRgbSha256);
 assert.deepEqual(reg.bounds,[[2078,3229,2549,3264],[2078,3413,2549,3448]]);
 assert.deepEqual(reg.source.map(r=>r.navPixels),[{0:2583,1:0,2:12955},{0:1270,1:0,2:13725}]);
 for(const zone of reg.source){assert.equal(zone.alphaPixels,Object.values(zone.navPixels).reduce((a,b)=>a+b));for(const [x,y,gid,navgid] of zone.cells){assert.ok(gid>4000&&gid<9500);assert.equal(navgid-14506,world.nav.grid[y*88+x]);}}
 assert.equal(gridHash,'7db08620e33f38397508794d13d3add621318efe0e7e1a3b16bfdff4854fcdce');
 assert.deepEqual(world.tactical.map(p=>p.id),[351,352,353,354,355,356]);
});
test('each scenic pixel is from an occupied Tiled square, abutments on either side and at the spine stay open',()=>{
 let n=0;for(const [top,bottom,...ends] of CROSSCOURT_OCCUPIED_ROWS)for(let z=top;z<bottom;z++)for(let i=0;i<ends.length;i+=2)for(let x=ends[i];x<ends[i+1];x++){
  n++;assert.equal(occupied(x+.25,z+.75),true);assert.equal(tiledNavClass(world.nav,...worldFromPixel(x+.25,z+.75)),2);
 }
 assert.equal(n,26680);
 for(const p of [[2480,3248],[2480,3436],[2509,3247],[2505,3433],[2304,3230],[2527.999,3434]])assert.equal(occupied(...p),true);
 for(const p of [[2544,3248],[2544,3436],[2480,3216],[2064,3248],[2064,3440],[2528,3434],[2303.99,3231]]){assert.equal(occupied(...p),false);assert.equal(tiledNavClass(world.nav,...worldFromPixel(...p)),0);}
 // Pixels of turf along the cracked rim and other occupied cells remain outside this specific repair.
 for(const p of [[2157,3262],[2436,3446],[2490,3270],[2505,3340],[2490,3432-45],[2560,3430]])assert.equal(occupied(...p),false);
});
test('two construction jobs have independent flag layouts, fractured slate, three brick patches and limestone fan',()=>{
 const [n,s]=reg.stats;assert.deepEqual(stones.map(r=>r.length),[175,224]);assert.ok(n.fossil>10&&n.chalk>25);assert.equal(n.terra,undefined);assert.ok(s.slate>40&&s.terra+s.brick>40);assert.equal(s.chalk,undefined);
 assert.deepEqual([n.split,s.split],[7,12]);assert.ok(n.root+s.root>40);
 const png=readFileSync(new URL(CROSSCOURT_ART,dir));assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20),png.readUInt8(25)],[1024,160,6]);
 for(const [zi,records] of stones.entries())for(const [mm,tilt,heading,flat] of records){assert.ok(mm>30&&mm<126&&tilt>=3&&tilt<=15&&heading<16);for(let i=0;i<flat.length;i+=2){const px=reg.bounds[zi][0]+flat[i]/4,py=reg.bounds[zi][1]+flat[i+1]/4;assert.ok(px>=2078&&px<=(zi?2528:2549)&&py>=reg.bounds[zi][1]&&py<reg.bounds[zi][3]);}}
});
test('single invisible-from-north draw grades the stone faces and curb to the soil without extending a stair or collision',()=>{
 const g=makeDormCrosscourts(worldFromPixel);assert.equal(g.tiledView,'angled');assert.equal(g.tiledMaterial,1);assert.equal(g.tiledCastShadow,false);assert.equal(g.tiledStructure,undefined);
 const n=g.pos.length/3;assert.equal(g.normal.length,n*3);assert.equal(g.uv.length,2*n);assert.ok(g.idx.length%3===0&&g.idx.length/3>4000&&g.idx.length/3<6800);
 let min=9,max=0,steep=0;const levels=new Set();for(let i=0;i<n;i++){
  const h=g.pos[i*3+1],nn=g.normal.subarray(i*3,i*3+3);assert.ok(Math.abs(Math.hypot(...nn)-1)<1e-5&&nn[1]>=0);if(nn[1]<.86)steep++;min=Math.min(min,h);max=Math.max(max,h);levels.add(Math.floor((h-3)*1000));
  const [px,pz]=pixelFromWorld(g.pos[3*i],g.pos[3*i+2]);const zone=pz>3300?1:0;assert.ok(Math.abs(g.uv[2*i]*512-(px-2078+2))<.001);assert.ok(Math.abs(g.uv[2*i+1]*80-(pz-reg.bounds[zone][1]+2+zone*40))<.001);
 }
 assert.ok(min>=3.035&&max>3.10&&max<3.13&&levels.size>60&&steep>450);
});
