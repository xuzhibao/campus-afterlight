import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepareTiledWorld,worldFromPixel} from '../src/ember/tiled-campus.js';
import {NORTH_ROAD,northView,newNorthWatch,northContext} from '../src/ember/north-watch.js';
import {NORTH_FRAMES,NORTH_SITES,northSheetPosition,northSheetPick,northSheetReport} from '../src/ember/north-watch-map.js';

const json=s=>JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/'+s+'.json',import.meta.url)));
const world=prepareTiledWorld(json('r277-world'),json('buildings'),json('game-bindings'));
const {local,campus}=NORTH_FRAMES;
const point=(x,y)=>{const [a,b]=worldFromPixel(x,y);return {x:a,z:b};};
const close=(a,b)=>assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])<1e-9,[a,b]);

test('the north fold includes the four route supports, west turn and whole teaching frontage',()=>{
 assert.deepEqual(local,{left:1056,top:416,width:896,height:576,scale:1});
 const native=[[1440,912],[1440,750],[1504,720],[1504,624],[1504,566.4]];
 NORTH_ROAD.forEach((q,i)=>close(northSheetPosition(local,q),[native[i][0]-1056,native[i][1]-416]));
 assert.deepEqual(NORTH_SITES.map(q=>q[3]),[NORTH_ROAD[4],NORTH_ROAD[2],NORTH_ROAD[0]]);
 for(const x of [1120,1318,1362,1406,1583.429,1630.286,1677.143,1888])
  assert.ok(northSheetPosition(local,point(x,490)));
 for(const p of world.tactical){
  assert.equal(northSheetPosition(local,p),null);
  close(northSheetPosition(campus,p),p.pixel.map(x=>x/8));
 }
});
test('a straight pick in either sheet returns native feet through both letterbox axes and fractional sizes',()=>{
 for(const [width,height] of [[426,276],[426,214],[426,360],[262.125,236.75],[596,206],[145,279]]){
  const rect={width,height,left:117.75,top:100.125};
  for(const f of [local,campus]){
   const scale=Math.min(width/f.width,height/f.height);
   const x0=rect.left+(width-f.width*scale)/2,y0=rect.top+(height-f.height*scale)/2;
   for(const q of [...NORTH_ROAD,...world.tactical]){
    const xy=northSheetPosition(f,q);if(!xy)continue;
    const [x,y]=xy.map(n=>n*scale/f.scale);
    close(northSheetPick(f,rect,x0+x,y0+y),[q.x,q.z]);
   }
   for(const [x,y] of [[-.1,1],[1,-.1],[f.width*scale+.1,1],[1,f.height*scale+.1]])
    assert.equal(northSheetPick(f,rect,x0+x,y0+y),null);
  }
 }
});
test('the local picture is half-open and never moves a missing unit onto an edge',()=>{
 const rect={left:12,top:16,width:448,height:288};
 assert.deepEqual(northSheetPosition(local,point(1056,416)),[0,0]);
 close(northSheetPosition(local,point(1951.99,991.99)),[895.99,575.99]);
 for(const [x,y] of [[1055.999,560],[1180,415.999],[1952,416],[1056,992],[2032,944]])
  assert.equal(northSheetPosition(local,point(x,y)),null);
 assert.deepEqual(northSheetPick(local,rect,12,16),worldFromPixel(1056,416));
 assert.equal(northSheetPick(local,rect,460,16),null);
 assert.equal(northSheetPick(local,rect,12,304),null);
});
test('repeated crop and campus picks cannot disclose unseen ownership or write an engineering order',()=>{
 const report=n=>{
  const s={player:world.start,northWatch:n};
  const prev=structuredClone(s);
  const read=()=>northView(n,northContext(s,world.nav,{outdoor:true,hp:86}));
  for(const f of [local,campus,local]){
   assert.equal(read().phase,'away');
   for(const p of NORTH_ROAD)northSheetPosition(f,p);
   northSheetPick(f,{left:0,top:0,width:448,height:288},224,152);
  }
  assert.deepEqual(prev,s);
  return [read(),northSheetReport(read())];
 };
 const hidden=newNorthWatch();hidden.last={occupied:true,connected:false};
 const held={...hidden,owner:'campus',raid:'back'};
 assert.deepEqual(report(hidden),report(held));
 assert.equal(report(hidden)[1].tone,'old');
});
test('only real supplied observations light a six-pane group; the party can wait or resume before filing',()=>{
 const read=(phase,connected)=>northSheetReport({phase,circuit:{connected}});
 for(const phase of ['guard','contest','order','build','lost','repair'])
  assert.equal(read(phase,false).power,'六窗停电');
 for(const phase of ['ready','defend','escort','sign','filed'])
  assert.equal(read(phase,true).power,'六窗亮灯');
 assert.equal(read('lost',false).line,'撤离队停步');
 assert.equal(read('filed',true).line,'两人已归队');
 assert.equal(read('away',true).tone,'old');
});
