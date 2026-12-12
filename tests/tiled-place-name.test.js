import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepareTiledWorld,tiledLineClear,worldFromPixel} from '../src/ember/tiled-campus.js';
import {dormApproachInSightline} from '../src/ember/tiled-dorm-wayfinding.js';
import {tiledBuildingBadge,tiledFootPlace,teachingWallNotice} from '../src/ember/tiled-place-name.js';
const read=k=>JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/'+k+'.json',import.meta.url)));
const world=prepareTiledWorld(read('r277-world'),read('buildings'),read('game-bindings'));
const foot=(u,v)=>{const [x,z]=worldFromPixel(u,v);return{x,z}};
const place=(u,v)=>{const p=foot(u,v);return tiledFootPlace(world,p,dormApproachInSightline(world.nav,world.getBuilding('dorm-08'),p))};
test('09 west, east, south, north plaque follow its real footprint; adjacent 07 wins along the shared street',()=>{
 for(const [u,v,side] of [[1215.85,3676,'西侧'],[1580,3676,'07西'],[1552,3676,'东侧'],[1392,3754,'南侧'],[1392,3600,'北侧']])
  assert.equal(place(u,v),side==='07西'?'07号宿舍 · 西侧':'09号宿舍 · '+side);
 assert.equal(place(1190,3676),'09号宿舍 · 西侧');
 assert.equal(place(2320,3792),'07号宿舍 · 南侧'); // R45 signed turn, not a new door.
 assert.equal(place(1214,3502),'08号宿舍 · 南侧');
});
test('R16 platform, R210 north working yard and #353 southern approach retain the station name only locally',()=>{
 for(const px of [[1378,2745],[1518,2944],[1424,3024],[1424,3071]])assert.equal(place(...px),'南区中继站');
 assert.equal(place(1424,3073),'南生活区');assert.equal(place(1424,3264),'南生活区');
 assert.equal(place(1280,2880),'校园道路');
 for(const p of world.tactical)assert.equal(place(...p.pixel),p.name);
});
test('west patrol names follow the walking feet, not the camera, the tin behind the rail or the six public pins',()=>{
 const command='西侧指挥所',relay='西侧旧中继',stand='田径场西看台';
 assert.equal(place(336,2896),command); // #351 public register and spawn.
 assert.equal(place(374.5,2858),relay); // #255 original painted feet.
 assert.equal(place(386,2858),relay); // Signed approach.
 assert.equal(place(399,2858),relay); assert.equal(place(401,2858),command);
 assert.equal(place(438,2704),stand); assert.equal(place(423,2704),stand);
 assert.equal(place(421,2704),'B区外坡'); // Just beyond the tin's signed reach.
 assert.equal(place(450,2705),command); // In range by radius alone; blocked terrace.
 assert.equal(place(515,2703),command); // #474 original equipment box across the rail.
 const survivor=foot(438,2704);
 assert.equal(tiledFootPlace(world,{...survivor,target:world.point(353),mode:'north'}),stand);
 assert.equal(tiledFootPlace(world,{...world.start,target:survivor,mode:'dimetric'}),command);
 assert.equal(world.tactical.length,6);
 for(const pin of world.tactical)assert.equal(place(...pin.pixel),pin.name);
});
test('physical porch and dining entrance keep their identities when camera and menu cues disappear',()=>{
 assert.equal(place(1384,3494),'08号宿舍 · 南廊');assert.equal(place(528,3664),'南区食堂');
 const p=foot(1215.85,3676),names=['north','follow','full','dimetric'].map(mode=>tiledFootPlace(world,{...p,mode,target:world.point(353)}));assert.deepEqual(new Set(names),new Set(['09号宿舍 · 西侧']));
});
test('the three visible R45 east-walk numbers identify the actual feet beside their painted marks',()=>{
 const ids=[733,734,735];
 const marks=world.manifest.authoredObjects.filter(o=>ids.includes(o.id));
 assert.deepEqual(marks.map(o=>[o.layerId,o.name,o.footOpaquePx]),[
  [94,'02 区号',[2566.5,3251]],[94,'04 区号',[2566.5,3435]],[94,'06 区号',[2566.5,3623]],
 ]);
 for(const [i,mark] of marks.entries()){
  const [u,v]=mark.footOpaquePx,label='宿舍东步道 · '+mark.name.replace(' ','');
  assert.equal(place(...mark.footOpaquePx),label);
  assert.equal(place(u-9,v-7),label);  // Across the painted numeral.
  assert.equal(place(u,v+17),'南生活区'); // Outside the local plate.
  assert.equal(place(...mark.footPx),['04','06','07'][i]+'号宿舍 · 东侧'); // Transparent crop bottom reaches the next dorm.
  const p=foot(u,v);
  assert.equal(tiledFootPlace(world,{...p,target:world.point(353),mode:'north'}),label);
  assert.equal(tiledFootPlace(world,{...world.start,target:p,mode:'dimetric'}),world.start.name);
 }
 assert.equal(place(2632,3416),'南生活区'); // #736 standing directional sign, across the walk.
 assert.equal(place(2565,3648),'南生活区'); // Separate #737 arrow to 07B.
 assert.equal(place(2515,3788),'07号宿舍 · 南侧'); // #738 southern turn.
});

test('north teaching wall names follow the outer five-volume silhouette, apart from the distant east station',()=>{
 const volumes=world.buildings.filter(b=>b.clusterId==='teaching-north');
 assert.equal(volumes.length,5);
 for(const [u,v,side] of [
  [2000,448,'东侧'],[2000,368,'东侧'],[1960,368,'东侧'],[1952.1,368,'东侧'],
  [1504,120,'北侧'],[1040,368,'西侧'],[1504,560,'南侧'],
 ]){
  const p=foot(u,v),expected='北教学楼 · '+side;
  assert.equal(place(u,v),expected);
  assert.equal(tiledFootPlace(world,{...p,target:world.point(352),mode:'full'}),expected);
 }
 // Exact #352 pin and #356 depot stay distinct even during a remote look.
 for(const pin of [world.point(352),world.point(356)]){
  assert.equal(tiledFootPlace(world,{...pin,target:foot(1960,368)}),pin.name);
 }
 assert.doesNotMatch(place(2096,368),/北教学楼/); // Across the road at the nursery.
});

test('a closed teaching wall gives its side, without posting a new entrance or directing unrelated stops',()=>{
 const x=foot(1952.1,368);
 assert.equal(teachingWallNotice(world,x),'北教学楼 · 东侧｜楼门封闭，沿外墙巡察');
 assert.equal(teachingWallNotice(world,foot(1504,560)),'北教学楼 · 南侧｜楼门封闭，沿外墙巡察');
 for(const p of [...world.tactical,foot(1384,3494),foot(2096,368)])assert.equal(teachingWallNotice(world,p),undefined);
 assert.ok(world.buildings.filter(b=>b.clusterId==='teaching-north').every(b=>!b.playableInterior));
});

test('all 33 roof stamps describe access, never a fall-through storey count for a closed volume',()=>{
 const visibleFloors=world.buildings.filter(b=>/\dF/.test(tiledBuildingBadge(b)));
 assert.deepEqual(visibleFloors.map(b=>[b.id,tiledBuildingBadge(b)]),[['dorm-08','1F'],['dining-01','3F']]);
 assert.equal(world.getBuilding('dorm-08').floors,6);
 const shells=world.buildings.filter(b=>b.clusterId&&!b.playableInterior);
 assert.equal(shells.length,23);
 assert.deepEqual(shells.filter(b=>b.type==='grandstand').map(tiledBuildingBadge),['A段','B段']);
 for(const b of world.buildings.filter(b=>!b.playableInterior&&b.type!=='grandstand')){
  assert.equal(tiledBuildingBadge(b),'楼门封闭');
  assert.equal(tiledBuildingBadge({...b,floors:12}),'楼门封闭');
 }
});

test('west stand approach strips retain the signed aid stop, rail boundaries and separate ground between them',()=>{
 for(const [x0,n,s,letter] of [[400,2208,2432,'A'],[432,2592,2848,'B']]){
  const label='西看台 · '+letter+'段';
  for(const v of [n,n+1,s-1]){
   assert.equal(place(x0,v),label);
   assert.equal(place(x0+15.9,v),label);
   assert.equal(place(x0-.1,v),v===s-1?(letter==='A'?'看台间草坡':'指挥所北坪'):letter+'区外坡');
   assert.equal(place(x0+16,v),'西侧指挥所');
  }
  assert.equal(place(x0+8,n-1),letter==='A'?'A区外坡':'看台间草坡');
  assert.equal(place(x0+8,s),letter==='A'?'看台间草坡':'西侧指挥所');
 }
 assert.equal(place(438,2704),'田径场西看台');
 assert.equal(place(438,2744),'西看台 · B段');
 assert.equal(place(438,2520),'看台间草坡');
 assert.equal(place(386,2858),'西侧旧中继');
});

test('the rear service walk includes both halves of the original open row, up to the north boundary',()=>{
 const back='北教学楼 · 北侧';
 for(const u of [1120,1136,1424,1439.94,1552,1887.99]){
  for(const v of [96,96.83,112,112.13,127.99]){
   assert.equal(place(u,v),back);
   assert.equal(teachingWallNotice(world,foot(u,v)),back+'｜楼门封闭，沿外墙巡察');
  }
 }
 for(const [u,v] of [[1119.9,112],[1888,112],[1552,95.99],[2000,112]]){
  assert.notEqual(place(u,v),back);
  assert.equal(teachingWallNotice(world,foot(u,v)),undefined);
 }
 for(const pin of world.tactical)assert.equal(place(...pin.pixel),pin.name);
});

test('west withdrawal names occupy only the surveyed junction and shoulders, independent of an order or a camera',()=>{
 const exits=[[336,2406,'A区岔口'],[400,2760,'看台草沟'],[420,2610,'B区北沿']];
 for(const [x,y,name] of exits){
  for(const [dx,dy] of [[0,0],[.28,.08],[-.12,-.23],[3,4]]){
   const p=foot(x+dx,y+dy);
   for(const mode of ['north','follow','full','dimetric']){
    assert.equal(tiledFootPlace(world,{...p,mode,target:world.point(353)}),name);
   }
  }
  assert.equal(tiledFootPlace(world,{...world.start,target:foot(x,y),mode:'full'}),'西侧指挥所');
 }
 // Across the native tile boundary, just outside its radius, and on B's rail.
 for(const [x,y,label] of [
  [336,2399.99,'看台西路'],[400,2751.99,'B区外坡'],[415.99,2610,'B区外坡'],
  [431.9,2593,'B区外坡'],[352.01,2406,'看台西路'],[438,2520,'看台间草坡'],
 ])assert.equal(place(x,y),label);
 assert.equal(place(432,2610),'西看台 · B段');
 assert.equal(place(400,2406),'西看台 · A段');
 assert.equal(place(438,2704),'田径场西看台');
 assert.equal(place(386,2858),'西侧旧中继');
 for(const pin of world.tactical)assert.equal(place(...pin.pixel),pin.name);
});

test('west ground follows the surveyed road, cracked spur, grass and apron only on the native walk',()=>{
 const mark=id=>world.manifest.authoredObjects.find(o=>o.id===id).footOpaquePx;
 assert.deepEqual(mark(219),[409,2417]);assert.equal(place(...mark(219)),'西看台 · A段'); // Rail takes priority.
 assert.equal(place(378,2417),'看台西路'); // The spur west of the cracks.
 assert.equal(place(378,2304),'A区外坡');
 assert.equal(place(...mark(233)),'看台间草坡');
 assert.equal(place(...mark(1152)),'B区外坡');
 assert.equal(place(391,2819),'指挥所北坪');
 for(const px of [[319,2500],[386,2143],[416,2190],[416,2450],[432,2470],[448,2520],[360,2820],[402,2849],[336,2896]])
  assert.equal(place(...px),'西侧指挥所');
 for(const terrain of [1,2]){
  const nav={...world.nav,grid:world.nav.grid.slice()};nav.grid[82*88+12]=terrain;
  assert.equal(place(396,2630),'B区外坡');
  assert.equal(tiledFootPlace({...world,nav},foot(396,2630)),'西侧指挥所');
 }
});

test('continuous west ground on both long walks and both short walks, also in reverse without orders',()=>{
 const relay=[386,2858],aid=[438,2704],turn=[400,2544],fork=[336,2406];
 for(const [path,names] of [
  [[relay,turn,fork],['西侧旧中继','指挥所北坪','B区外坡','看台草沟','B区外坡','看台间草坡','看台西路','A区岔口']],
  [[aid,fork],['田径场西看台','西看台 · B段','B区外坡','看台间草坡','看台西路','A区岔口']],
  [[relay,[400,2760]],['西侧旧中继','指挥所北坪','B区外坡','看台草沟']],
  [[aid,[420,2610]],['田径场西看台','西看台 · B段','B区外坡','B区北沿']],
 ]){
  for(const reverse of [false,true]){
   const points=reverse?[...path].reverse():path,labels=[];
   for(let i=1;i<points.length;i++){
    const a=worldFromPixel(...points[i-1]),b=worldFromPixel(...points[i]);
    assert.ok(tiledLineClear(world.nav,a,b,true));
    const steps=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.1);
    for(let k=0;k<=steps;k++){
     const p={x:a[0]+(b[0]-a[0])*k/steps,z:a[1]+(b[1]-a[1])*k/steps};
     const label=tiledFootPlace(world,p);
     if(labels.at(-1)!==label)labels.push(label);
     assert.equal(tiledFootPlace(world,{...p,target:world.point(353),mode:'north'}),label);
    }
   }
   assert.deepEqual(labels,reverse?[...names].reverse():names);
  }
 }
});

test('A north shoulder follows the two-row bend, without extending the rail or the grandstand',()=>{
 const source=id=>world.manifest.authoredObjects.find(o=>o.id===id);
 assert.deepEqual(source(1146).pixelRect.slice(0,2),[416,2144]);
 assert.equal(place(...source(195).footOpaquePx),'A区外坡');
 for(const [u,v] of [[406,2190],[415.985,2190],[371,2144],[359,2176],[348,2208]]){
  const label=place(u,v);
  assert.equal(label,u===371||u===359?'看台西路':'A区外坡');
 }
 assert.equal(place(373,2144),'A区外坡');
 assert.equal(place(361,2176),'A区外坡');
 assert.equal(place(406,2208),'西看台 · A段');
});
