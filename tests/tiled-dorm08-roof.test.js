import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDorm08Roof,DORM08_ROOF} from '../src/ember/tiled-look-dorm08-roof.js';

// Independent reconstruction of image-to-plan registration, then a vertical
// triangle ray: this checks the shipped positions and UVs, not author tags.
const n=3320.65,r=3362.20,s=3414.15;
const toWorld=(x,z)=>[-253.25+.2*x,-263.2+.2*z];
function ray(x,y){
 const v=(y-n)/(s-n),left=1236.35-4.20*v,right=1557.15-.20*v;
 const row=y<r?3385+46*(y-n)/(r-n):3431+46*(y-r)/(s-r);
 const [X,Z]=toWorld(1221.25+320*(x-left)/(right-left),row);
 const h=23.4+2*(1-Math.abs(row-3431)/46),hits=[];
 for(let i=0;i<mesh.idx.length;i+=3){
  const [a,b,c]=mesh.idx.slice(i,i+3),p=mesh.pos,uv=mesh.uv;
  const A=a*3,B=b*3,C=c*3,dx=X-p[A],dz=Z-p[A+2],x1=p[B]-p[A],z1=p[B+2]-p[A+2],x2=p[C]-p[A],z2=p[C+2]-p[A+2],den=x1*z2-z1*x2;
  if(Math.abs(den)<1e-6)continue;
  const u=(dx*z2-dz*x2)/den,v=(x1*dz-z1*dx)/den;
  if(Math.min(u,v,1-u-v)<-1e-5)continue;
  const blend=(m,k,j)=>m[a*k+j]*(1-u-v)+m[b*k+j]*u+m[c*k+j]*v;
  hits.push({delta:blend(p,3,1)-h,x:2816*blend(uv,2,0),y:3840*blend(uv,2,1)});
 }
 return hits.sort((a,b)=>a.delta-b.delta);
}
const [mesh]=makeDorm08Roof(toWorld,'art/north-reference.png');
const at=(hits,delta)=>hits.find(q=>Math.abs(q.delta-delta)<.005);
const native=(p,x,y,tol=.23)=>Math.hypot(p.x-x,p.y-y)<tol;

test('plaque, bare zinc and eastern weathered apron have one fixed orientation on the pitched skin',()=>{
 for(const [x,y] of [[1263.5,3337.5],[1302.5,3349.5],[1530.63,3335.3],[1455.52,3389.63],[1510.24,3397.13],[1490.3,3410.47]]){
  const q=at(ray(x,y),0);
  assert.ok(q&&native(q,x,y),[x,y,'wrong pigment or pitch',JSON.stringify(q)].join());
 }
 assert.deepEqual(DORM08_ROOF.sourceNumber.alpha,[1256,3328,1308,3356]);
});
test('R222 stepped wide repair rises out of the original pans only within the stepped footprint',()=>{
 for(const [x,y,inside] of [[1260.3,3392.4,true],[1260.3,3388.4,false],[1357.33,3384.61,true],
  [1429.72,3392.25,true],[1457.2,3393.2,false],[1463.2,3406.31,true],[1481.2,3406.31,false]]){
  const hits=ray(x,y);assert.ok(at(hits,0));assert.equal(Boolean(at(hits,.111)),inside,[x,y].join());
  if(inside)assert.ok(native(at(hits,.111),x,y));
 }
});
test('the three painted shadows stay off the deck; the closed housing and its two shorter flanks rise separately',()=>{
 for(const [x,y,min,max] of [[1394.4,3374.2,1,2.4],[1310.2,3368.8,.3,.57],[1490.31,3368.8,.3,.57]]){
  const hits=ray(x,y),floor=at(hits,0);assert.ok(floor);
  assert.ok(Math.abs(floor.x-x)>16,'painted hardware on the supporting floor');
  assert.ok(hits.at(-1).delta>min&&hits.at(-1).delta<max,'wrong standing profile');
 }
 for(const [x,y] of [[1415.31,3373.76],[1378.20,3361.86],[1323.28,3375.42],[1505.61,3373.67]]){
  const hits=ray(x,y);assert.ok(hits.length);assert.ok(hits.every(q=>q.delta<.12));
  assert.ok(hits.every(q=>Math.abs(q.x-x)>16),'painted shadow retained on a roof seam');
 }
});
test('all closed housing/rake faces have front-winding normals; material stays in the angled metal pass',()=>{
 const p=mesh.pos,idx=mesh.idx,n=mesh.normal,families=new Set();
 for(let i=0;i<idx.length;i+=3){
  const [a,b,c]=[idx[i]*3,idx[i+1]*3,idx[i+2]*3];
  const u=[0,1,2].map(k=>p[b+k]-p[a+k]),v=[0,1,2].map(k=>p[c+k]-p[a+k]);
  const cross=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],length=Math.hypot(...cross);
  assert.ok(length>1e-8,'collapsed seam');
  assert.ok(cross.reduce((s,j,k)=>s+j*n[a+k],0)/length>.989,'inverted face');
  if(Math.abs(n[a+1])<.01)families.add(Math.abs(n[a])>.9?(n[a]>0?'east':'west'):(n[a+2]>0?'south':'north'));
 }
 assert.deepEqual([...families].sort(),['east','north','south','west']);
 assert.equal(mesh.tiledMaterial,4);assert.equal(mesh.tiledView,'angled');assert.equal(mesh.tiledCastShadow,true);
 assert.ok(mesh.pos.length/3<900,'unbatched excess on the two-pitch shell');
});
