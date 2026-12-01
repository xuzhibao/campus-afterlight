import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {test} from 'node:test';
import {createRuntime,createWorld,validWorld} from '../src/game/sim/campus-rts.js';
import {decodeCampusMap} from '../src/game/sim/campus-map.js';
const R=await decodeCampusMap(JSON.parse(await fs.readFile(new URL('../src/ember/campus-layout.json',import.meta.url))).navigation);
const scanner={x:70,z:330},filter='campus.quest.filter_core';
const cargo={from:'dining',to:'dorm',item:filter,maxQuantity:1};
const command=(r,type,target={},queue=false,id='lin')=>r.submit({unitIds:[id],type,target,queue});
const world=(profile)=>createWorld('pressure-'+profile,{routeMode:true,pressure:profile});
const seen=(r)=>r.snapshot().sites.dining.seen;
const heat=(r,id='lin')=>r.snapshot().scan.units[id].heat;
const lin=(r)=>r.observe().units[0];
const nativeTrial=(profile,route)=>{
 const r=createRuntime(R,world(profile));assert.ok(command(r,'Search',{site:'dining',routeId:route}).accepted);
 let min=160,max=0,warnTick=null,slowTicks=0,counters=0,exposure=0,latest=0;
 for(let t=0;t<1000;t++){
  r.tick();const h=heat(r);min=Math.min(min,h);max=Math.max(max,h);
  const point=lin(r); if(R.lineOfSight(scanner,point))exposure++;
  assert.ok(Number.isInteger(h)&&h<=150&&h>=0);
  if(h>=48&&warnTick===null)warnTick=t+1;
  if(h>=105){slowTicks++;assert.ok(warnTick!==null);}
  if(h!==latest)counters++;
  latest=h;if(seen(r))return{ticks:t+1,min,max,warnTick,slowTicks,counters,exposure};
 }
 throw new Error('did not reach site');
};
test('actual route and pressure options present different speed decisions on the original campus',()=>{
 const busyQuick=nativeTrial('busy','quick'),busyCovered=nativeTrial('busy','covered');
 const calmQuick=nativeTrial('calm','quick'),calmCovered=nativeTrial('calm','covered');
 assert.ok(busyQuick.slowTicks>30&&busyCovered.slowTicks===0&&busyQuick.warnTick!==null);
 assert.ok(busyQuick.ticks>busyCovered.ticks&&calmQuick.ticks<calmCovered.ticks);
 assert.equal(calmQuick.slowTicks+calmCovered.slowTicks,0);
 console.log('native pressure qualification',{busyQuick,busyCovered,calmQuick,calmCovered});
});
test('covered recovery, pause, reload and route changes keep authoritative cargo and heat',()=>{
 let r=createRuntime(R,world('busy'));
 assert.ok(command(r,'Search',{site:'dining',routeId:'quick'}).accepted);
 let t=0;while(!seen(r)&&++t<600)r.tick();assert.ok(seen(r));
 assert.ok(command(r,'Haul',{...cargo,routeId:'quick'}).accepted);
 t=0;while((lin(r).cargo[filter]!==1||heat(r)<60)&&++t<550)r.tick();
 assert.equal(lin(r).cargo[filter],1);assert.ok(heat(r)>=60);
 const snap=JSON.parse(JSON.stringify(r.snapshot()));assert.ok(validWorld(snap));const q=createRuntime(R,JSON.parse(JSON.stringify(snap)));
 for(let i=0;i<35;i++){r.tick();q.tick();assert.deepEqual(r.snapshot(),q.snapshot());}
 r.setPaused(true);for(let i=0;i<8;i++)r.tick();assert.deepEqual(r.snapshot(),q.snapshot());
 r.setPaused(false);assert.ok(command(r,'Stop',{}).accepted);r.tick();
 assert.equal(lin(r).cargo[filter],1);
 assert.ok(command(r,'Haul',{...cargo,routeId:'covered'}).accepted);
 t=0;while(r.snapshot().sites.dorm.stock[filter]!==1&&++t<850)r.tick();
 const w=r.snapshot();assert.equal(w.sites.dorm.stock[filter],1);assert.equal(w.sites.dining.stock[filter],undefined);assert.equal(lin(r).cargo[filter],undefined);
 assert.ok(heat(r)<60);
});
test('pressure validator fences malformed mode state, and healthy modes have no new scan fields',()=>{
 const p=world('busy');assert.ok(validWorld(p));
 for(const mut of [w=>{w.scan.profile='impossible'},w=>{w.scan.units.lin.heat=-1},w=>{w.scan.units.lin.heat=151},w=>{delete w.scan.units.qiao},w=>{w.scan.units.else={heat:0}},w=>{delete w.routeMode}]){
  const x=structuredClone(p);mut(x);assert.equal(validWorld(x),false);
 }
 for(const option of [{},{drill:true},{routeMode:true}]){
  const w=createWorld('preserved',option);
  assert.ok(validWorld(w));assert.ok(!Object.hasOwn(w,'scan'));assert.ok(!Object.hasOwn(createRuntime(R,w).observe(),'scan'));
 }
});
test('scan line-of-sight work is bounded and observe never modifies saved state',()=>{
 let calls=0;
 const map={...R,lineOfSight(...a){calls++;return R.lineOfSight(...a);}};
 const r=createRuntime(map,world('busy'));command(r,'Search',{site:'dining',routeId:'quick'});
 const at=calls;
 for(let i=0;i<80;i++)r.tick();
 assert.ok(calls-at<=80*3, {calls,at});
 const saved=r.snapshot();
 const view=r.observe();assert.ok(view.scan);for(let i=0;i<20;i++)r.observe();
 assert.deepEqual(r.snapshot(),saved);
});
test('pressure profile follows actual visibility and a common tick, independent of selected worker',()=>{
 for(const id of ['lin','qiao','yu']){
  const r=createRuntime(R,world('busy'));assert.ok(command(r,'Search',{site:'dining',routeId:'quick'},false,id).accepted);
  let visible=0,hidden=0,warn=false;
  for(let k=0;k<650&&!seen(r);k++){
   const old=heat(r,id);r.tick();
   const u=r.observe().units.find(x=>x.id===id);const reveal=R.lineOfSight(scanner,u);
   const expected=reveal?Math.min(150,old+1):Math.max(0,old-3);
   assert.equal(heat(r,id),expected);
   if(reveal)visible++;else hidden++;
   if(heat(r,id)>=48)warn=true;
  }
  assert.ok(seen(r)&&visible>=100&&hidden>=1&&warn,id);
 }
});
test('busy, calm, route preview and older save keys cannot load or overwrite one another',async()=>{
 const {RTS_SAVE_KEY,makeRtsStore}=await import('../src/game/persistence/rts-save.js');
 const m=new Map([['old-campus-save','keep']]);const kv={getItem:key=>m.get(key)??null,setItem:(key,value)=>m.set(key,value)};
 const table=[
  ['',{},createWorld('old')],['.drill',{drill:true},createWorld('drill',{drill:true})],
  ['.routes',{routeMode:true},createWorld('preview',{routeMode:true})],
  ['.routes.calm',{routeMode:true,pressure:'calm'},world('calm')],['.routes.busy',{routeMode:true,pressure:'busy'},world('busy')]
 ];
 for(const [suffix,o,w] of table){const s=makeRtsStore(kv,o);assert.ok(s.save(w),suffix);assert.equal(JSON.parse(m.get(RTS_SAVE_KEY+suffix)).worldId,w.worldId);}
 for(const [suffix,o,w] of table)for(const [alt,o2,v] of table){if(alt===suffix)continue;
  const before=m.get(RTS_SAVE_KEY+suffix);const s=makeRtsStore(kv,o);assert.equal(s.save(v),false,alt+' into '+suffix);assert.equal(m.get(RTS_SAVE_KEY+suffix),before);
  m.set(RTS_SAVE_KEY+suffix,JSON.stringify(v));assert.equal(s.load().ok,false,alt+' loaded in '+suffix);m.set(RTS_SAVE_KEY+suffix,before);
 }
 assert.equal(m.get('old-campus-save'),'keep');
});
test('actual cooling changes HUD signature without forcing 3D redraw, and plain remains unchanged',async()=>{
 const {buildUiSignature,buildSceneSignature}=await import('../src/ember/rts/coordinator.js');
 const c=createRuntime(R,world('busy')),p=c.observe(),p2=structuredClone(p);
 const selected=new Set(['lin']);
 p.scan.units.lin.heat=50;p.scan.units.lin.los=false;p.scan.units.lin.warned=true;
 p2.scan.units.lin.heat=47;p2.scan.units.lin.los=false;p2.scan.units.lin.warned=false;
 assert.notEqual(buildUiSignature(p,selected,'lin',false),buildUiSignature(p2,selected,'lin',false));
 assert.equal(buildSceneSignature(p,selected,0,'high',0),buildSceneSignature(p2,selected,0,'high',0));
 assert.equal(buildUiSignature(c.observe(),selected,'lin',false),buildUiSignature(structuredClone(c.observe()),selected,'lin',false));
});
