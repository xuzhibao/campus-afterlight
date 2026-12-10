import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDorm09Roof,DORM09_ROOF as spec} from '../src/ember/tiled-look-dorm09-roof.js';

const world=(x,z)=>[x*.2-253.25,z*.2-263.2];
const groups=makeDorm09Roof(world,'north-reference');
const near=(a,b,e=.00014)=>assert.ok(Math.abs(a-b)<e,`${a} vs ${b} (tolerance ${e})`);
const rows=spec.sourceRakeRows,mins=[1236.45,1233.45],maxs=[1557.25,1557.18];
const blend=(a,b,u)=>a+(b-a)*u;
const host=spec.footprintPx;
function project(x,v){
 const whole=(v-rows[0])/(rows[2]-rows[0]),u=(x-blend(...mins,whole))/(blend(...maxs,whole)-blend(...mins,whole));
 const z=v<rows[1]?(v-rows[0])/(rows[1]-rows[0])*.5:.5+(v-rows[1])/(rows[2]-rows[1])*.5;
 return [...world(blend(host[0],host[2],u),blend(host[1],host[3],z)),23.4+4*Math.min(z,1-z)];
}
// Sample the triangles actually submitted, not the registration metadata.
function column(x,v){
 const [xx,zz,plain]=project(x,v),hits=[];
 for(const g of groups){const p=g.pos,uv=g.uv;
  for(let i=0;i<g.idx.length;i+=3){
   const a=g.idx[i]*3,b=g.idx[i+1]*3,c=g.idx[i+2]*3,da=[p[b]-p[a],p[b+2]-p[a+2]],db=[p[c]-p[a],p[c+2]-p[a+2]],det=da[0]*db[1]-da[1]*db[0];
   if(Math.abs(det)<1e-7)continue;
   const X=xx-p[a],Z=zz-p[a+2],u=(X*db[1]-Z*db[0])/det,w=(Z*da[0]-X*da[1])/det;
   if(Math.min(u,w,1-u-w)<-.00005)continue;
   const h=p[a+1]+u*(p[b+1]-p[a+1])+w*(p[c+1]-p[a+1]),s=g.idx[i]*2,t=g.idx[i+1]*2,d=g.idx[i+2]*2;
   hits.push({rel:h-plain,h,material:g.tiledMaterial,sx:2816*((1-u-w)*uv[s]+u*uv[t]+w*uv[d]),sy:3840*((1-u-w)*uv[s+1]+u*uv[t+1]+w*uv[d+1])});
  }
 }
 return hits.sort((a,b)=>b.h-a.h);
}
test('09 has four separately edged native plate islands at a single physical height apiece, not a continuous band',()=>{
 assert.deepEqual(spec.patches.map(p=>p.rects.length),[1,2,1,1]);
 const points=[[1348.3,3583.25,.155],[1494.2,3596.3,.142],[1511.7,3613.3,.142],[1325.3,3643.6,.128],[1472.3,3648.7,.112]];
 for(const [x,v,h] of points){
  const hits=column(x,v).filter(q=>q.material===4);
  assert.equal(hits.length,1,x+','+v);near(hits[0].rel,h);
  near(hits[0].sx,x,.08);near(hits[0].sy,v,.08);
 }
 // Both gaps across the north/south group, the 09 plate on the NW pitch,
 // and the open left-hand notch of the L-shaped eastern replacement.
 for(const [x,v] of [[1310.4,3584.6],[1412.3,3584.3],[1380.4,3643.3],[1464.3,3613.1],[1528.6,3630.8],[1265.3,3574.3],[1298.6,3596.2]]){
  const g=column(x,v)[0];near(g.rel,0);near(g.sx,x,.08);near(g.sy,v,.08);
 }
});
test('source number, membrane and closed lid occupy distinct, correctly registered surfaces; there is no second painted hatch on the deck',()=>{
 assert.deepEqual(spec.sourceHardware.map(s=>s.alpha),[[1388,3614,1451,3638],[1394,3598,1451,3628]]);
 const top=column(1416.2,3618.5);assert.ok(top[0].rel>.89&&top[0].rel<.94);
 assert.equal(top[0].material,4);assert.ok(top[0].sx>1403&&top[0].sx<1430&&top[0].sy>3598&&top[0].sy<3608);
 assert.ok(top.some(q=>q.material===2&&Math.abs(q.rel-.075)<.001));
 // Former painted top and southeast shadow: every unobstructed low-deck
 // sample comes from original warm 09 roof metal outside the equipment stamp.
 for(let x=1395.35;x<1451;x+=3.77)for(let y=3598.27;y<3628.4;y+=2.13){
  const low=column(x,y).filter(q=>q.material===4&&q.rel<.16);
  assert.ok(low.length>0,`${x} ${y}`);
  for(const hit of low)assert.ok(hit.sx<1393.5||hit.sx>1451.5||hit.sy<3597.5||hit.sy>3628.6);
 }
 assert.ok(column(1401.7,3632.4).some(q=>q.material===2&&q.rel>.03));
 assert.ok(column(1429.7,3633.6).some(q=>q.material===2&&q.rel>.03));
 assert.equal(column(1422.1,3631.7)[0].material,4); // gap between separate tar toes
 assert.equal(column(1435.9,3625.05)[0].material,2);
});
test('the closed hatch has all four actual side orientations and its own front pixels only on its front',()=>{
 const dirs=new Set(),front=[];
 const [x0,z0]=project(1393.9,3612.4),[x1,z1]=project(1442.7,3624);
 for(const g of groups.filter(g=>g.tiledMaterial===4))for(let i=0;i<g.idx.length;i+=3){
  const ix=[g.idx[i],g.idx[i+1],g.idx[i+2]],p=ix.map(j=>Array.from(g.pos.slice(3*j,3*j+3))),
   [x,y,z]=[0,1,2].map(k=>p.reduce((s,q)=>s+q[k],0)/3),j=ix[0],n=g.normal.slice(j*3,j*3+3);
  if(x<=x0||x>=x1||z<=z0||z>=z1||y<25.04||Math.abs(n[1])>.1)continue;
  const u=ix.map(i=>[g.uv[i*2]*2816,g.uv[i*2+1]*3840]);
  if(n[0]>.9)dirs.add('east');if(n[0]<-.9)dirs.add('west');
  if(n[2]>.9)dirs.add('south');if(n[2]<-.9)dirs.add('north');
  if(Math.max(...u.map(q=>q[0]))-Math.min(...u.map(q=>q[0]))>42&&Math.max(...u.map(q=>q[1]))-Math.min(...u.map(q=>q[1]))>11)front.push(n[2]);
 }
 assert.deepEqual([...dirs].sort(),['east','north','south','west']);
 assert.equal(front.length,2);assert.ok(front.every(n=>n>.98));
});
