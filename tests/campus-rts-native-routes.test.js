import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
const ROOT=process.cwd();
const live=(p)=>pathToFileURL(ROOT+'/'+p).href;
const {createWorld,createRuntime,validWorld}=await import(live('src/game/sim/campus-rts.js'));
const {decodeCampusMap}=await import(live('src/game/sim/campus-map.js'));
const {navigation}=JSON.parse(await fs.readFile(ROOT+'/src/ember/campus-layout.json'));
const map=await decodeCampusMap(navigation);
const F='campus.quest.filter_core', via={x:-26,z:486};
const haul={from:'dining',to:'dorm',item:F,maxQuantity:1};
const mode=()=>createRuntime(map,createWorld('route-test',{routeMode:true}));
const actor=(r)=>r.observe().units.find(u=>u.id==='lin');
const tickUntil=(r,until,onTick=()=>{},limit=1000)=>{for(let i=0;i<limit;i++){r.tick();onTick(actor(r));if(until())return i+1};throw new Error('did not arrive')};
const trace=()=>{ const t=[];return {add:u=>t.push({x:u.x,z:u.z}),n:()=>t.length,via:()=>Math.min(...t.map(p=>Math.hypot(p.x-via.x,p.z-via.z))),all:()=>t};};
const cmd=(r,type,target,queue=false)=>r.submit({unitIds:['lin'],type,target,queue});
const see=(r)=>r.observe().sites.find(x=>x.id==='dining').seen;
const ownership=(r)=>{const w=r.snapshot();return (w.sites.dining.stock[F]??0)+(w.sites.dorm.stock[F]??0)+(w.workbenchRecovery[F]??0)+w.units.reduce((s,u)=>s+(u.cargo[F]??0)+(u.current?.wip?.[F]??0),0)};
test('native raster two routes based on actual positions rather than estimated progress',()=>{
 const results={};
 for(const routeId of ['quick','covered']){
  const r=mode(),t=trace();
  assert.deepEqual(r.observe().sites[1].items,null);
  assert.ok(cmd(r,'Search',{site:'dining',routeId}).accepted);
  tickUntil(r,()=>see(r),t.add);
  assert.deepEqual({x:actor(r).x,z:actor(r).z},{x:-148,z:474});
  assert.equal(ownership(r),1);
  results[routeId]={n:t.n(),via:t.via()};
 }
 assert.ok(results.covered.n>=results.quick.n+15,JSON.stringify(results));
 assert.ok(results.covered.via<2&&results.quick.via>20,JSON.stringify(results));
 console.log({actual_route_traces:results});
});
test('persist a queued covered route and restore return transport without ownership duplication',()=>{
 let r=mode();
 assert.ok(cmd(r,'Move',{x:99,z:369}).accepted);
 assert.ok(cmd(r,'Search',{site:'dining',routeId:'covered'},true).accepted);
 r.tick();
 let snap=JSON.parse(JSON.stringify(r.snapshot()));
 assert.ok(validWorld(snap)); assert.equal(snap.units[0].queue[0].target.routeId,'covered');
 r=createRuntime(map,snap);const t=trace();tickUntil(r,()=>see(r),t.add);assert.ok(t.via()<2);
 assert.ok(cmd(r,'Haul',{...haul,routeId:'covered'}).accepted);
 tickUntil(r,()=>actor(r).cargo[F]===1,()=>assert.equal(ownership(r),1));
 for(let i=0;i<26;i++)r.tick();
 snap=JSON.parse(JSON.stringify(r.snapshot()));
 assert.ok(validWorld(snap));assert.equal(snap.units[0].current.target.routeId,'covered');
 r=createRuntime(map,snap);const u=trace();
 tickUntil(r,()=>r.observe().sites[0].items[F]===1,x=>{u.add(x);assert.equal(ownership(r),1)});
 assert.ok(u.via()<2);assert.deepEqual([actor(r).x,actor(r).z],[108,370]);
});
test('a covered order stopped after its return waypoint must not go backward when reissued',()=>{
 let r=mode();assert.ok(cmd(r,'Search',{site:'dining',routeId:'quick'}).accepted);tickUntil(r,()=>see(r));
 assert.ok(cmd(r,'Haul',{...haul,routeId:'covered'}).accepted);
 tickUntil(r,()=>actor(r).cargo[F]===1&&actor(r).x>=35);
 assert.ok(cmd(r,'Stop',{}).accepted);r.tick();
 assert.equal(ownership(r),1);assert.equal(actor(r).cargo[F],1);
 assert.ok(cmd(r,'Haul',{...haul,routeId:'covered'}).accepted);
 const tail=trace();tickUntil(r,()=>r.observe().sites[0].items[F]===1,x=>{assert.equal(ownership(r),1);tail.add(x)});
 assert.ok(tail.via()>45);
});
test('invalid route target, mode and save data do not mutate world',()=>{
 for(const options of [{},{drill:true},{routeMode:true}]){
  const r=createRuntime(map,createWorld('isolation',options)); const s=r.snapshot();
  for(const routeId of [null,'fake',{id:'covered'}, ...(options.routeMode?[]:['covered'])]){
   assert.equal(cmd(r,'Search',{site:'dining',routeId}).accepted,false);assert.deepEqual(r.snapshot(),s);
  }
  assert.equal(cmd(r,'Search',{site:'dorm',routeId:'covered'}).accepted,false);
  assert.equal(cmd(r,'Move',{x:108,z:370,routeId:'covered'}).accepted,false);
 }
 const r=mode();assert.ok(cmd(r,'Search',{site:'dining',routeId:'covered'}).accepted);
 assert.ok(validWorld(r.snapshot()));
 const changed=r.snapshot();changed.pending[0].target.routeId='invalid';
 assert.equal(validWorld(changed),false);
});
test('blocked known waypoint rejects covered movement and preserves stock/held resources',()=>{
 const closed={...map,route:(a,b)=>b.x===via.x&&b.z===via.z?{status:'partial',path:[{x:b.x+2,z:b.z}]}:map.route(a,b)};
 const r=createRuntime(closed,createWorld('blocked-route-test',{routeMode:true}));
 assert.ok(cmd(r,'Search',{site:'dining',routeId:'covered'}).accepted);
 for(let i=0;i<16;i++)r.tick();
 assert.equal(see(r),false);assert.equal(actor(r).current,null);assert.deepEqual([actor(r).x,actor(r).z],[102,370]);assert.equal(ownership(r),1);
 assert.ok(cmd(r,'Search',{site:'dining',routeId:'quick'}).accepted);tickUntil(r,()=>see(r));
});
test('route namespace save restore and backup stay isolated from peace and drill',async()=>{
 const {makeRtsStore,RTS_SAVE_KEY}=await import(live('src/game/persistence/rts-save.js'));
 const mem=new Map([['legacy-campus-save','keep']]);
 const kv={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)};
 const common=makeRtsStore(kv),d=makeRtsStore(kv,{drill:true}),p=makeRtsStore(kv,{routeMode:true});
 const peace=createWorld(),battle=createWorld('campus-rts-drill',{drill:true}),routes=createWorld('campus-rts-routes',{routeMode:true});
 assert.equal(common.save(peace),true);assert.equal(d.save(battle),true);assert.equal(p.save(routes),true);
 for(const [s,w] of [[common,routes],[d,routes],[p,peace],[p,battle]])assert.equal(s.save(w),false);
 assert.equal(p.save({...routes,tick:2}),true);
 mem.set(RTS_SAVE_KEY+'.routes','bad');
 assert.equal(p.load().recovered,true);assert.deepEqual(p.load().world,routes);
 assert.deepEqual(common.load().world,peace);assert.deepEqual(d.load().world,battle);
 assert.equal(mem.get('legacy-campus-save'),'keep');
});
