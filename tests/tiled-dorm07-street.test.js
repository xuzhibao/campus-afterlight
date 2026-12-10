import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDorm07Street,DORM07_STREET as art} from '../src/ember/tiled-look-dorm07-street.js';
import {DORM07_ROOF as roof} from '../src/ember/tiled-look-dorm07-roof.js';
import {DORM07_NATIVE as native} from '../src/ember/tiled-dorm07-registration.js';
const world=(u,v)=>[-253.25+u*.2,-263.2+v*.2];
const groups=makeDorm07Street(world,'original');
const [x0,z0]=world(art.footprint[0],art.footprint[1]),[x1,z1]=world(art.footprint[2],art.footprint[3]);
const near=(n,w)=>assert.ok(Math.abs(n-w)<.0001,`${n} <> ${w}`);
test('07 retains the single six-floor 184m footprint, the original two entrances and south pigments',()=>{
 assert.equal(art.nativeId,363);assert.equal(x1-x0,184);near(z1-z0,16.8);
 assert.deepEqual(art.portals.map(p=>[p.id,p.code,p.cx]),[[570,'07A',1802],[571,'07B',2312]]);
 assert.equal(art.s.length,223);assert.deepEqual(native.rows.map(a=>a[2].length),[34,33,36,38,41,41]);
 assert.equal(art.n.length,214);assert.equal(art.e.length,10);assert.equal(art.w.length,12);
 assert.equal(native.ochres.length,8);for(const [row,c] of native.ochres)assert.ok(art.s.some(x=>x.row===row&&x.c===c));
 for(const g of groups){assert.equal(g.tiledView,'angled');assert.equal(g.tiledAsset,'original');assert.equal(g.tiledSignal,undefined);
  assert.equal(g.normal.length,g.pos.length);assert.equal(g.uv.length*3,g.pos.length*2);
  for(let i=0;i<g.pos.length/3;i++){near(Math.hypot(...g.normal.subarray(i*3,i*3+3)),1);assert.ok(Number.isFinite(g.pos[i*3]));
   const [u,v]=g.uv.subarray(i*2,i*2+2);assert.ok(u*2816>1594&&u*2816<2531&&v*3840>3598&&v*3840<3754)}
 }
});
function strike(side,u,y,slope=0){
 const axis=side==='w'||side==='e'?0:2,t=2-axis,w={n:z0,s:z1,e:x1,w:x0}[side],s=side==='s'||side==='e'?1:-1,origin=axis===2?x0:z0;
 let best=-Infinity,mat;
 for(const g of groups)for(let i=0;i<g.idx.length;i+=3){
  const vv=[0,1,2].map(j=>g.idx[i+j]*3),dv=vv.map(k=>s*(g.pos[k+axis]-w));
  if(dv.every(d=>d>2||d< -2))continue;
  const [a,b,c]=vv.map((k,j)=>[g.pos[k+t]-origin-slope*dv[j],g.pos[k+1]]);
  const q=b[0]-a[0],r=c[0]-a[0],l=b[1]-a[1],h=c[1]-a[1],det=q*h-r*l;if(Math.abs(det)<1e-8)continue;
  const tx=u-a[0],ty=y-a[1],v=(tx*h-ty*r)/det,j=(q*ty-l*tx)/det;if(v<-.000001||j<-.000001||v+j>1.000001)continue;
  const d=dv[0]*(1-v-j)+dv[1]*v+dv[2]*j;if(d>best){best=d;mat=g.tiledMaterial}
 }
 return [best,mat];
}
test('south panes, north corridor, west landings, east lights and both closed porch doors have real measured rebates',()=>{
 for(const [side,list,depth] of [['s',art.s,-.445],['n',art.n,-.38],['w',art.w,-.49],['e',art.e,-.49]]){
  for(const i of [3,Math.floor(list.length*.49),list.length-3]){const q=list[i],u=q.a+(q.b-q.a)*.34,y=q.lo+(q.hi-q.lo)*.32;
   for(const s of [-.18,.18]){const [d,k]=strike(side,u,y,s);near(d,depth);assert.equal(k,3)}
  }
 }
 for(const p of art.portals){
  const u=(p.cx-art.footprint[0])*.2;near(strike('s',u-.9,5.17)[0],-.63);near(strike('s',u+2.04,7.48)[0],p.canopy);near(strike('s',u+.9,8.66)[0],.32);
 }
});
test('the gables close to the ridge and all four original roof fixtures sit on the two-tone roof; laundry is eight finite folded strips',()=>{
 for(const side of ['w','e'])for(const u of [.45,1.25,6.01,8.4,15.5]){
  const h=23.4+2*(1-Math.abs(u-8.4)/8.4);near(strike(side,u,h-.06)[0],0);
 }
 assert.equal(roof.housings.length,4);assert.deepEqual(roof.cloth.map(p=>p[0]),[811,812,813,814,815,816,817,818]);
 assert.deepEqual(roof.number,[562,2027,3624,2080,3663]);
 const deck=groups.find(g=>g.tiledMaterial===4);for(const c of roof.cutRects){assert.ok(c[2]>c[0]&&c[3]>c[1]);assert.ok(c[0]>roof.number[3]||c[2]<roof.number[1]);}
 for(const [,a,t,b,f] of roof.cloth){
  let raised=false;
  for(let i=0;i<deck.pos.length/3;i++){const u=deck.uv[i*2]*2816,v=deck.uv[i*2+1]*3840;if(u>a&&u<b&&v>t&&v<f&&deck.pos[i*3+1]>25.1){raised=true;break}}
  assert.ok(raised);
 }
});
