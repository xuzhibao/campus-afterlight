import test from 'node:test';
import assert from 'node:assert/strict';
import {DORM_MIDDLE,makeDormMiddle} from '../src/ember/tiled-look-dorm-middle.js';
import {middleRoofs} from '../src/ember/tiled-look-dorm-middle-roofs.js';
import {makeDormShells} from '../src/ember/tiled-look-dorm-pair.js';
import {worldFromPixel} from '../src/ember/tiled-campus.js';

test('03 borrowed glass is registered only on its three unpublished elevations',()=>{
 const [three,four]=DORM_MIDDLE;
 assert.deepEqual(three.source.pigments,[[2,0],[4,12]]);
 assert.equal(three.openings.s.length,97);
 for(const o of three.openings.s)assert.ok(o.src&&!o.glassRect);
 assert.ok(Object.values(four.openings).flat().every(o=>!o.glassRect));
 assert.deepEqual(['n','w','e'].map(s=>three.openings[s].length),[89,12,3]);
 const chips=three.source.returnGlass;
 for(const [kind,swatches] of Object.entries(chips)){
  const borrowed=['n','w','e'].flatMap(s=>three.openings[s]).filter(o=>o.kind===kind);
  assert.ok(borrowed.every(o=>!o.src&&swatches.includes(o.glassRect)));
  assert.equal(new Set(borrowed.map(o=>o.glassRect)).size,swatches.length);
  for(const [l,t,r,b] of swatches){
   const address=three.openings.s.find(o=>o.src[0]<l&&o.src[1]<t&&r<o.src[2]&&b<o.src[3]);
   assert.ok(address&&!three.source.pigments.some(([row,col])=>row===address.row&&col===address.col));
   assert.ok([l,t,r,b].every(v=>v%1===.5));
  }
 }
});
test('only 104 recessed glass quads change; west stairs, hall and bath retain their three physical depths',()=>{
 const old=DORM_MIDDLE.map(d=>({...d,openings:Object.fromEntries(Object.entries(d.openings).map(([side,os])=>
  [side,os.map(({glassRect,...o})=>o)]))}));
 const native='art/north-reference.png',base=makeDormShells(worldFromPixel,native,old,middleRoofs,'r277-dorm-middle');
 const groups=makeDormMiddle(worldFromPixel,native),d=DORM_MIDDLE[0];
 const [[x0,z0],[x1]]= [[d.footprint[0],d.footprint[1]],[d.footprint[2],d.footprint[3]]].map(p=>worldFromPixel(...p));
 const hits=new Map();
 for(const side of ['n','w','e'])for(const o of d.openings[side]){
  const recessed=o.kind==='stair'?.50:o.kind==='bath'?.31:.39;
  const u=(o.a+o.b)/2,y=(o.lo+o.hi)/2;
  const center=side==='n'?[x0+u,y,z0+recessed]:side==='w'?[x0+recessed,y,z0+u]:[x1-recessed,y,z0+u];
  hits.set(center.map(v=>v.toFixed(3)).join(','),o);
 }
 assert.equal(hits.size,104);
 for(let i=0;i<groups.length;i++){
  const g=groups[i],old=base[i];
  for(const key of ['pos','normal','idx'])assert.deepEqual(g[key],old[key]);
  if(g.tiledMaterial!==3){assert.deepEqual(g.uv,old.uv);continue}
  assert.equal(g.uv.length,old.uv.length);
  for(let j=0;j<g.uv.length;j+=8){
   const uv=g.uv.subarray(j,j+8),original=old.uv.subarray(j,j+8);
   if(uv.every((v,k)=>v===original[k]))continue;
   const center=[0,1,2].map(k=>[0,1,2,3].reduce((s,v)=>s+g.pos[j/2*3+v*3+k]/4,0));
   const key=center.map(v=>v.toFixed(3)).join(','),o=hits.get(key);
   assert.ok(o,'unexpected change outside a measured return: '+key);
   hits.delete(key);
   for(let k=0;k<8;k++){
    const p=uv[k]*(k%2?3840:2816),half=k%2?1:0;
    assert.ok([o.glassRect[half],o.glassRect[half+2]].some(v=>Math.abs(v-p)<.0003));
   }
  }
 }
 assert.equal(hits.size,0);
});
