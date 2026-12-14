import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeTiledContactField} from '../src/ember/tiled-light.js';
import {makeGalleryCanopy,makeNorthGalleryCanopy,makeSouthGalleryCanopy,makeGalleryBend} from '../src/ember/tiled-look-gallery-canopy.js';
import {makeBox,mapLayerVisible,receivesLocalTrace} from '../src/ember/renderer.js';
import {worldFromPixel,pixelFromWorld,prepareTiledWorld,tiledNavClass,tiledFootFree,buildTiledModel,SLOW} from '../src/ember/tiled-campus.js';

const read=f=>JSON.parse(readFileSync(new URL('../public/ember-campus/tiled-r277/'+f+'.json',import.meta.url)));
const manifest=read('r277-world'),world=prepareTiledWorld(manifest,read('buildings'),read('game-bindings'));
const {sprites,pages}=read('sprites'),images=Object.fromEntries(pages.map(p=>[p.file,{width:p.size[0],height:p.size[1]}]));
const grove=parts=>makeGalleryCanopy(worldFromPixel,parts,images);
const {item,groups,contacts}=grove(sprites);
const upper=parts=>makeNorthGalleryCanopy(worldFromPixel,parts,images);
const lower=parts=>makeSouthGalleryCanopy(worldFromPixel,parts,images);
const north=upper(sprites),south=lower(sprites);
const verge=parts=>makeGalleryBend(worldFromPixel,parts,images),bend=verge(sprites);
const cuts=sprites.filter(p=>p.sourceComponent===item.sourceComponent);

test('the centre cut of layer-3 canopy 117 remains independent of its neighbours',()=>{
  assert.deepEqual(cuts.map(s=>s.id),[1,2,3].map(i=>'canopy-component-117-part-'+i));
  assert.equal(item,cuts[1]);
  assert.equal(item.sourceRgbaSha256,'6c8634acfa829e8e7a9d8741785afdc05bc25e689bb8de6e72f74875d3449d6b');
  assert.deepEqual(item.crop,[208,305,33,72]);
  assert.equal(grove(sprites.filter(s=>s!==item)),undefined);
  for(const patch of [{sourceLayerId:4},{id:'copy'},{role:'prop'},{pixelRect:[1945,1378,33,72]},{footPx:[1960,1451]}])
    assert.equal(grove([{...item,...patch}]),undefined);
});

test('the north fork uses exactly the original north strip and two visible stems',()=>{
  assert.equal(north.item,cuts[0]);
  assert.equal(north.item.sourceRgbaSha256,'88dfe6bb2da2e55ee50d85ebb188c54dfb8e0d93b466e9a445ea55f4d240e70d');
  assert.deepEqual(north.item.crop,[403,305,29,72]);
  assert.deepEqual(north.item.pixelRect,[1947,1307,29,72]);
  assert.equal(upper(sprites.filter(s=>s!==north.item)),undefined);
  for(const patch of [{sourceLayerId:4},{id:'copy'},{role:'prop'},{pixelRect:[1947,1308,29,72]},{crop:item.crop},{footPx:[1960,1379]}])
    assert.equal(upper([{...north.item,...patch}]),undefined);
  assert.deepEqual(north.contacts.map(s=>s.footPx),[[1956.5,1331.5],[1957.5,1376.5]]);
});

test('the south turn retains three native shafts, not the four pixels from the preceding neck',()=>{
  assert.equal(south.item,cuts[2]);
  assert.equal(south.item.sourceRgbaSha256,'0a9823b3d9939f1dae867666806e194473ad9deaab6f5424fff30c449a3c83c1');
  assert.deepEqual(south.item.crop,[660,305,52,65]);
  assert.deepEqual(south.item.pixelRect,[1920,1451,52,65]);
  assert.equal(lower(sprites.filter(s=>s!==south.item)),undefined);
  for(const patch of [{sourceLayerId:4},{id:'copy'},{role:'prop'},{pixelRect:[1920,1451,52,66]},{crop:item.crop},{footPx:[1946,1515]}])
    assert.equal(lower([{...south.item,...patch}]),undefined);
  assert.deepEqual(south.contacts.map(s=>s.footPx),[[1956.5,1476.5],[1926.5,1500.5],[1945.5,1515.5]]);
  const stems=south.groups.find(g=>g.name==='r277-gallery-stems'),collars=new Set();
  for(let i=0;i<stems.pos.length;i+=3)if(stems.pos[i+1]===3){
    const [x,z]=pixelFromWorld(stems.pos[i],stems.pos[i+2]);
    const socket=south.contacts.find(({footPx:[a,b]})=>Math.hypot(x-a,z-b)<1.3);
    assert.ok(socket);
    collars.add(socket);
  }
  assert.equal(collars.size,3);
});

test('the bend follows four original trunks without taking the walk or the wall display',()=>{
  assert.deepEqual(bend.map(tree=>tree.item.id),[135,154,158,159].map(i=>'canopy-component-'+i));
  assert.deepEqual(bend.flatMap(tree=>tree.contacts.map(c=>c.footPx)),[[1896,1459.5],[1897,1500.5],[1867,1500.5],[1921,1551.5]]);
  assert.deepEqual(verge(sprites.filter(p=>p.id==='canopy-component-124')),[]);
  assert.deepEqual(makeGalleryBend(worldFromPixel,sprites,{[item.file]:images[item.file]}).map(tree=>tree.item.id),['canopy-component-159']);
  for(const tree of bend){
    const {item,groups,contacts}=tree;
    for(const patch of [{sourceLayerId:4},{id:'copy'},{role:'prop'},{pixelRect:south.item.pixelRect},{crop:south.item.crop},{source:south.item.source}])
      assert.deepEqual(verge([{...item,...patch}]),[]);
    const [a,b]=contacts[0].footPx;
    let planted=0;
    for(const {pos} of groups)for(let i=0;i<pos.length;i+=3){
      const [x,z]=pixelFromWorld(pos[i],pos[i+2]);
      if(tree===bend[0])assert.ok(z>1442.13);
      if(pos[i+1]!==3)continue;
      assert.ok(Math.hypot(x-a,z-b)<1.12);
      planted++;
    }
    assert.ok(planted>0);
  }
});

for(const part of [north,south,...bend])test(part.item.id+': contact changes stay at the old and new sockets',()=>{
  for(const s of part.contacts){
    const pt=worldFromPixel(...s.footPx);
    assert.equal(tiledNavClass(world.nav,...pt),SLOW);
    assert.ok(tiledFootFree(world.nav,...pt));
  }
  const field=parts=>makeTiledContactField(world,parts,worldFromPixel);
  const old=field([part.item]),now=field(part.contacts);
  let changes=0;
  for(let i=0;i<old.rgba.length;i+=4)if(old.rgba[i]!==now.rgba[i]){
    const a=i/4%now.width*8+4,b=Math.floor(i/4/now.width)*8+4;
    assert.ok([part.item,...part.contacts].some(({footPx:[x,z]})=>Math.hypot(a-x,b-z)<13));
    changes++;
  }
  assert.ok(changes>0);
});

for(const section of [{item,groups},north,south,...bend])test(section.item.id+': closed shells stay in their source strip, with player trace and no new targets',()=>{
  const {item,groups}=section,[left,top,w,hgt]=item.pixelRect,[u0,v0]=item.crop;
  assert.equal(groups.length,2);
  for(const g of groups){
    assert.equal(g.tiledAsset,item.file);
    assert.ok(!g.billboard&&!g.id&&!g.entrance&&!g.tiledSignal&&receivesLocalTrace(g));
    assert.equal(mapLayerVisible(g,{pitch:Math.PI/2}),false);
    for(const yaw of [45,135,225,315])assert.ok(mapLayerVisible(g,{pitch:Math.PI/6,yaw:yaw*Math.PI/180}));
    assert.ok(g.pos.every(Number.isFinite)&&g.color.every(Number.isFinite));
    if(g.tiledMaterial===6)assert.equal(g.color.length,g.pos.length);
    const edges=new Map();
    for(let i=0;i<g.pos.length;i+=3){
      const [x,h,z]=g.pos.subarray(i,i+3),[a,b]=pixelFromWorld(x,z);
      assert.ok(a>=left&&a<left+w&&b>=top&&b<top+hgt&&h>=3&&h<9.64);
      if(h<=5)assert.equal(tiledNavClass(world.nav,x,z),SLOW);
      const u=g.uv[i/3*2]*1024,v=g.uv[i/3*2+1]*1024;
      assert.ok(u>=u0&&u<u0+w&&v>=v0&&v<v0+hgt);
    }
    for(let i=0;i<g.idx.length;i+=3){
      const tri=[...g.idx.subarray(i,i+3)].map(j=>g.pos.subarray(j*3,j*3+3).join(':'));
      for(let j=0;j<3;j++){
        const a=tri[j],b=tri[(j+1)%3];assert.notEqual(a,b);
        const k=[a,b].sort().join('|'),edge=edges.get(k)??[0,0];
        edge[a<b?0:1]++;edges.set(k,edge);
      }
    }
    for(const counts of edges.values())assert.deepEqual(counts,[1,1]);
  }
});

test('the three cuts and four bend crowns share two tinted atlas bins; centre contacts and all original ground orders remain valid',()=>{
  const build=parts=>buildTiledModel(world,images,makeBox,{sprites:parts});
  const before=build(sprites.map(p=>p===item?{...p,sourceComponent:'archived'}:p)),after=build(sprites);
  const cards=model=>model.groups.filter(g=>g.billboard).reduce((sum,g)=>sum+g.idx.length/6,0);
  assert.equal(cards(before)-cards(after),1);
  assert.equal(after.sourceSpriteCount,668);
  const canopy=model=>model.groups.filter(g=>g.name==='r277-gallery-crowns');
  assert.equal(canopy(after).length,2);
  for(const batch of canopy(after)){
    assert.equal(batch.tiledTextureMode,3);
    assert.equal(batch.pos.length,batch.color.length);
    const source=[{item,groups},north,south,...bend].filter(o=>o.item.file===batch.tiledAsset);
    assert.equal(source.length,batch.tiledAsset===item.file?4:3);
    const prev=canopy(before).find(g=>g.tiledAsset===batch.tiledAsset);
    for(const key of ['pos','normal','uv','color']){
      let at=0,prevAt=0;
      for(const part of source){
        const cells=part.groups.find(g=>g.name==='r277-gallery-crowns')[key];
        assert.deepEqual(batch[key].subarray(at,at+cells.length),cells);at+=cells.length;
        if(part.item!==item){
          assert.deepEqual(prev[key].subarray(prevAt,prevAt+cells.length),cells);prevAt+=cells.length;
        }
      }
      assert.equal(at,batch[key].length);assert.equal(prevAt,prev[key].length);
    }
  }
  assert.deepEqual(before.groups.filter(g=>g.tiledView==='north'),after.groups.filter(g=>g.tiledView==='north'));
  assert.deepEqual(contacts.map(s=>s.footPx),[[1958.5,1397.5],[1958.5,1423.5],[1957.5,1450.5]]);
  for(const c of [item,...contacts])assert.ok(tiledFootFree(world.nav,...worldFromPixel(...c.footPx)));
  const old=before.tiledLook.contact,now=after.tiledLook.contact;
  let changes=0;
  for(let i=0;i<old.rgba.length;i+=4)if(old.rgba[i]!==now.rgba[i]){
    const a=i/4%now.width*8+4,b=Math.floor(i/4/now.width)*8+4;
    assert.ok([item,...contacts].some(({footPx:[x,z]})=>Math.hypot(a-x,b-z)<13));
    changes++;
  }
  assert.ok(changes>0);
  assert.deepEqual([...world.nav.grid],manifest.navigation.cells);
  assert.equal(world.nav.grid.length,10560);assert.equal(world.tactical.length,6);
});
