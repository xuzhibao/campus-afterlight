import test from 'node:test';
import assert from 'node:assert/strict';
import {takeTiledArchive,ARCHIVE_CHANGED} from '../src/ember/tiled-archive-handoff.js';
import {readCampusEpoch} from '../src/ember/campus-restore-store.js';

const key='ember-campus-r277-v1',role={mapId:'ember-campus-r277',version:3,player:{x:1,z:7,meters:0},bag:[],containers:[],logs:[],options:{},layouts:{},rpg:{version:2}};
const text=JSON.stringify(role);
function slot(main=null){
 const slots=new Map([[key,main],['legacy','legacy-byte-string'],[key+'-dungeon-run-v1','unaltered run'],[key+'-dungeon-result-v1','unaltered result']]);
 let writes=[];
 return {writes,getItem:k=>slots.get(k)??null,setItem(k,v){slots.set(k,v);writes.push(k);}};
}
const epoch=newEpoch=>({newEpoch:()=>newEpoch});
test('Continue takes the latest travel and receipt even if title was parked earlier; only its writer epoch changes',()=>{
 const s=slot(text),staleTitle=s.getItem(key),advanced={...role,player:{x:8,z:9,meters:12.56},fieldNote:{state:'recorded'}};
 s.setItem(key,JSON.stringify(advanced));const granted=takeTiledArchive(s,key,staleTitle,epoch('new-run'));
 assert.equal(granted.reload,true);assert.equal(granted.raw,s.getItem(key));assert.equal(readCampusEpoch(advanced),'');
 assert.deepEqual(JSON.parse(granted.raw),{...advanced,campusEpoch:'new-run'});
 assert.deepEqual(s.writes,[key,key]);
});
test('a first page and successive direct resumes have distinct generations and preserve a terminal archive',()=>{
 const s=slot(),fallen={...role,rpg:{version:2,hp:0,maxHp:81,campusCasualty:{fallen:true}},pz:{permanentTrauma:3,fallenSurvivor:{attacker:'感染体'}},aidCache:{state:'issued'}};
 const a=takeTiledArchive(s,key,null,{fresh:fallen,...epoch('first')});
 const b=takeTiledArchive(s,key,a.raw,epoch('second'));const c=takeTiledArchive(s,key,b.raw,epoch('third'));
 assert.equal(b.reload,false);assert.equal(c.reload,false);
 assert.deepEqual(JSON.parse(c.raw),{...fallen,campusEpoch:'third'});
 for(const stale of [a,b])assert.notEqual(readCampusEpoch(JSON.parse(s.getItem(key))),stale.epoch);
 assert.equal(s.getItem('legacy'),'legacy-byte-string');assert.equal(s.getItem(key+'-dungeon-run-v1'),'unaltered run');assert.equal(s.getItem(key+'-dungeon-result-v1'),'unaltered result');
});
test('a fresh game cannot replace a record established after an empty title or one that advanced after confirmation',()=>{
 const s=slot(text);for(const title of [null,JSON.stringify({...role,campusEpoch:'obsolete'})]){
  assert.throws(()=>takeTiledArchive(s,key,title,{fresh:role,...epoch('reset')}),{message:ARCHIVE_CHANGED});
 }
 assert.deepEqual(s.writes,[]);assert.equal(s.getItem(key),text);
});
test('invalid or unrelated v3, expired handoff and unavailable sinks never write a forged or stale role',()=>{
 for(const raw of [JSON.stringify({...role,mapId:'legacy'}),JSON.stringify({...role,rpg:{}}),'{}','null','{',JSON.stringify({...role,campusEpoch:0})]){
  const s=slot(raw);assert.throws(()=>takeTiledArchive(s,key,raw,epoch('new')));assert.deepEqual(s.writes,[]);
 }
 const s=slot(text);s.setItem=()=>{throw Error('quota')};assert.throws(()=>takeTiledArchive(s,key,text,epoch('new')),/quota/);assert.equal(s.getItem(key),text);
 let n=0;const changed=slot(text);changed.getItem=()=>++n===1?text:JSON.stringify({...role,campusEpoch:'intervening'});
 assert.throws(()=>takeTiledArchive(changed,key,text,epoch('disowned')),{message:ARCHIVE_CHANGED});assert.deepEqual(changed.writes,[]);
});
