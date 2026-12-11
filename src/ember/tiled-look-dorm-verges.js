// Pale precast stones along the original grass / pavement joint. Top UVs register
// the original as-built stone and mortar, including the local wear; the mitres,
// lowered corners and short grassward faces are real geometry with face normals.
import {DORM_CURBS} from './tiled-dorm-verge-registration.js';
import {R277_MATERIAL} from './tiled-light.js';

export function makeDormVergeKerbs(worldFromPixel,groundAsset){
  const pos=[],normal=[],uv=[],idx=[];
  function face(points){
    const p=points.map(([x,z,h])=>{const [wx,wz]=worldFromPixel(x,z);return [wx,3+h,wz]});
    const a=p[0],v=p[1].map((c,i)=>c-a[i]),w=p[2].map((c,i)=>c-a[i]);
    const n=[v[1]*w[2]-v[2]*w[1],v[2]*w[0]-v[0]*w[2],v[0]*w[1]-v[1]*w[0]],L=Math.hypot(...n),first=pos.length/3;
    for(let j=0;j<p.length;j++){
      pos.push(...p[j]);normal.push(n[0]/L,n[1]/L,n[2]/L);uv.push(points[j][0]/2816,points[j][1]/3840);
    }
    for(let i=1;i<p.length-1;i++)idx.push(first,first+i,first+i+1);
  }
  for(const row of DORM_CURBS)for(const [joint,z,mm,sag,breakage] of row){
    // 1px vertical joint survives between the neighboring units. The undercut
    // starts just inside the last neutral pixel, wholly clear of the grass.
    const x=joint+1.06,r=joint+9.88,t=z-3.73,b=z+.88,cx=(x+r)/2,cz=(t+b)/2;
    const off=.16+.15*breakage,bank=mm/1000,lean=sag*.001/(r-x);
    const ring=[[x+.21,t],[x,t+.24],[x,b-off],[x+off,b],[r-.21,b],[r,b-.23],[r,t+.22],[r-.24,t]];
    const ht=(u,v)=>bank+(u-cx)*lean+(v-cz)*.0017;
    const edge=ring.map(([u,v])=>[u,v,ht(u,v)-.016]);
    const cap=ring.map(([u,v])=>{const a=cx+(u-cx)*.94,d=cz+(v-cz)*.90;return [a,d,ht(a,d)]});
    const base=ring.map(([u,v])=>[u,v,.004]);
    for(let i=0;i<ring.length;i++){
      const j=(i+1)%ring.length;
      face([[cx,cz,bank],cap[i],cap[j]]);
      face([cap[i],edge[i],edge[j],cap[j]]);
      face([edge[i],base[i],base[j],edge[j]]);
    }
  }
  return {name:'r277-dorm-grassward-kerbs',pos:new Float32Array(pos),normal:new Float32Array(normal),
    uv:new Float32Array(uv),idx:new Uint32Array(idx),color:[1,1,1],tiledAsset:groundAsset,
    tiledMaterial:R277_MATERIAL.stone,tiledTextureMode:2,tiledView:'angled',tiledCastShadow:false};
}
