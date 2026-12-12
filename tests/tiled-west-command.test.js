import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inflateSync} from 'node:zlib';
import {makeWestCommand,westCommandProp,WEST_DUTY_FLOOR} from '../src/ember/tiled-look-west-command.js';
import {prepareTiledWorld,buildTiledModel,worldFromPixel,tiledNavClass,tiledFootFree,BLOCKED} from '../src/ember/tiled-campus.js';
import {WEST_RELAY_NOTE} from '../src/ember/tiled-field-note.js';
import {mapLayerVisible,makeBox} from '../src/ember/renderer.js';

const read=name=>JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/'+name+'.json',import.meta.url)));
const manifest=read('r277-world'),world=prepareTiledWorld(manifest,read('buildings'),read('game-bindings'));
const {sprites,pages}=read('sprites'),art=manifest.art.northReference;
const command=makeWestCommand(worldFromPixel,art,sprites);

test('west duty post lifts only ten authenticated aftermath cards from the original 668',()=>{
 const ids=[250,253,255,257,261,264,265,268,269,270];
 assert.deepEqual([...command.lifted].map(p=>p.id).sort((a,b)=>a-b),ids);
 for(const s of command.lifted){
   assert.equal(westCommandProp({...s,sourceLayerId:30}),false);
   assert.equal(westCommandProp({...s,footPx:[0,0]}),false);
   assert.equal(westCommandProp({...s,source:{...s.source,gid:0}}),false);
 }
 const pagesOnly=Object.fromEntries(pages.map(p=>[p.file,{width:1024,height:1024}]));
 const before=buildTiledModel(world,pagesOnly,makeBox,{sprites});
 const after=buildTiledModel(world,{...pagesOnly,[art]:{width:2816,height:3840},[WEST_DUTY_FLOOR]:{width:112,height:92}},makeBox,{sprites});
 const cards=m=>m.groups.filter(g=>g.billboard).reduce((n,g)=>n+g.idx.length/6,0);
 assert.equal(before.sourceSpriteCount,668);assert.equal(after.sourceSpriteCount,668);
 assert.equal(cards(before)-cards(after),ids.length);
 assert.deepEqual(before.groups.filter(g=>g.tiledView==='north'),after.groups.filter(g=>g.tiledView==='north'));
 assert.equal(after.groups.filter(g=>g.name?.startsWith('r277-west-command-')).length,5);
 const apron=after.groups.find(g=>g.tiledAsset===WEST_DUTY_FLOOR);
 assert.equal(apron.tiledView,'angled');assert.ok(!apron.tiledStructure&&!apron.tiledCastShadow);
 const cover=m=>m.tiledLook.contact.rgba;
 assert.notDeepEqual(cover(before),cover(after));
 for(let i=0;i<cover(after).length;i+=4)if(cover(before)[i]!==cover(after)[i]){
   const x=i/4%352*8,z=Math.floor(i/4/352)*8;
   assert.ok(x>=208&&x<=392&&z>=2808&&z<=2944);
 }
});
test('the kiosk, crates, braces, deadwood, lamp and generator touch only BLOCK; hand-over tile and relay are unchanged',()=>{
 assert.equal(command.feet.length,13);
 for(const [x,z,r,s] of command.feet)for(const px of [x,r])for(const pz of [z,s]){
   assert.equal(tiledNavClass(world.nav,...worldFromPixel(px,pz)),BLOCKED);
 }
 assert.equal(world.nav.grid.length,10560);
 assert.deepEqual([...world.nav.grid],manifest.navigation.cells);
 assert.deepEqual([world.start.x,world.start.z],worldFromPixel(336,2896));
 assert.equal(world.tactical.length,6);
 const relay=sprites.find(s=>s.id===255);
 assert.deepEqual(relay.footPx,WEST_RELAY_NOTE.footPx);
 assert.equal(relay.source.gid,WEST_RELAY_NOTE.gid);
 for(const p of [[336,2896],WEST_RELAY_NOTE.approachPx])assert.ok(tiledFootFree(world.nav,...worldFromPixel(...p)));
});
test('west structures have outward unit normals, bounded north-sheet UVs, explicit shadow casting and no north alias',()=>{
 assert.equal(command.groups.length,5);
 for(const group of command.groups){
   assert.equal(group.tiledAsset,art);
   assert.equal(group.tiledStructure,true);assert.equal(group.tiledCastShadow,true);
   assert.equal(group.billboard,undefined);
   assert.ok(!mapLayerVisible(group,{pitch:Math.PI/2}));
   assert.ok(mapLayerVisible(group,{pitch:Math.PI/6}));
   const {pos,normal,uv,idx}=group;
   assert.ok(pos.every(Number.isFinite)&&uv.every(x=>x>=0&&x<=1));
   assert.equal(normal.length,pos.length);assert.equal(uv.length*3,pos.length*2);
   for(let i=0;i<idx.length;i+=3){
     const [a,b,c]=Array.from(idx.subarray(i,i+3),j=>3*j);
     const p=[0,1,2].map(k=>pos[b+k]-pos[a+k]),q=[0,1,2].map(k=>pos[c+k]-pos[a+k]);
     const n=[0,1,2].map(j=>p[(j+1)%3]*q[(j+2)%3]-p[(j+2)%3]*q[(j+1)%3]);
     const dot=n.reduce((v,f,j)=>v+f*normal[a+j],0);
     assert.ok(dot/Math.hypot(...n)>.999);
   }
 }
});

test('the duty floor supplies only the 1,278 lifted R61 and R137 finish pixels',()=>{
 const png=readFileSync(new URL('../public/ember-campus/tiled-r277/'+WEST_DUTY_FLOOR,import.meta.url));
 assert.equal(png.readUInt32BE(16),112);assert.equal(png.readUInt32BE(20),92);
 const pixels=inflateSync(png.subarray(41,41+png.readUInt32BE(33)));
 let count=0;
 for(let z=0;z<92;z++){
   const off=z*(112*4+1);
   assert.equal(pixels[off],0);
   for(let x=0;x<112;x++){
     const alpha=pixels[off+x*4+4];
     if(!alpha)continue;
     assert.equal(alpha,255);
     assert.ok([[261,2799,300,2817],[234,2864,272,2889],[305,2832,344,2850],[331,2856,343,2863]]
       .some(([l,t,r,b])=>x+233>=l&&x+233<r&&z+2798>=t&&z+2798<b));
     count++;
   }
 }
 assert.equal(count,1278);
});
