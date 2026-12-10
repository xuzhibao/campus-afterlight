// Low-relief flags in the real southern forecourt of dorm 08. Their joints
// register to the original layer-1 stone band, 10 px by 8 px. Angled only:
// north keeps its artwork and the same collision/entry coordinates.
export const DORM_COURT_PAVING=Object.freeze({
  buildingId:'dorm-08',sourceLayer:1,sourceBuilding:364,sourceSizePx:Object.freeze([2816,3840]),
  boundsPx:Object.freeze([1326,3484,1437,3502]),doorWalkPx:Object.freeze([1384,3494]),
  flags:33,rows:3,columns:11,material:'ground',groundY:3,
});

const rows=[[3484.08,3490.25],[3490.66,3498.25],[3498.65,3501.95]];
// Heights are centimetres above the source ground, measured at each flag's
// centre. The flags in the centre have settled along the well-trodden entry.
const heights=[
  [5.4,6.4,6.9,5.0,5.3,4.4,4.8,5.9,6.5,6.3,5.3],
  [4.9,6.9,5.5,7.4,5.4,4.8,4.3,4.9,6.8,6.0,5.3],
  [5.9,5.2,6.4,6.6,4.8,5.4,4.6,5.2,6.8,5.7,5.1],
];
// Hand-set chips/splits, spaced apart; the painted footprint and its paving
// outline are untouched. Split direction is fixed to campus coordinates.
const splitSpec=new Map([[2,[.50,.25]],[17,[.42,-.55]],[20,[.63,.46]]]);
const chips=new Map([[3,[.9,.18]],[9,[1.17,.35]],[15,[.13,1.24]],[18,[.95,.2]],[25,[.25,.77]]]);
const dirs=[[1,1],[-1,1],[1,-1],[-1,-1],[-1,1],[1,1]];
const inset=(p,c,s)=>[p[0]+(c[0]-p[0])*s,p[1]+(c[1]-p[1])*s];
const clip=(poly,dist)=>{
  const out=[];
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length],da=dist(a),db=dist(b);
    if(da>=0)out.push(a);
    if((da<0)!==(db<0)){const t=da/(da-db);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}
  }
  return out;
};

export function makeDormCourtPaving(worldFromPixel,groundAsset){
  const pos=[],normal=[],uv=[],idx=[];
  const [w,h]=DORM_COURT_PAVING.sourceSizePx;
  const vertex=(p,y,tex=p)=>{
    const [x,z]=worldFromPixel(...p);
    return {world:[x,y,z],uv:[tex[0]/w,tex[1]/h]};
  };
  const tri=(a,b,c)=>{
    const p=a.world,u=b.world.map((v,i)=>v-p[i]),v=c.world.map((n,i)=>n-p[i]);
    const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],length=Math.hypot(...n);
    const faceNormal=n.map(s=>s/length),i=pos.length/3;
    for(const q of [a,b,c]){pos.push(...q.world);normal.push(...faceNormal);uv.push(...q.uv);}
    idx.push(i,i+1,i+2);
  };
  for(let r=0;r<rows.length;r++)for(let j=0;j<11;j++){
    const id=r*11+j,[zStart,z1]=rows[r],seam=1326+j*10,x0=seam+.71,x1=seam+10.24;
    // The already-modelled stair lies above this row. Leave the stair assembly
    // wholly intact and stop in front of its lip; no coplanar face at the join.
    const z0=r===0&&x1>1367.7&&x0<1400.65?3487.04:zStart;
    const cx=(x0+x1)/2,cz=(z0+z1)/2,[chE,chW]=chips.get(id)??[.12,.14];
    const poly=[[x0,z0+chW],[x0,z1-.10],[x0+.18,z1],[x1-chE,z1],[x1,z1-chE*.85],[x1,z0+.16],[x1-.22,z0],[x0+chW,z0]];
    const crack=splitSpec.get(id);
    let pieces=[poly];
    if(crack){
      const line=p=>p[0]-(x0+(x1-x0)*crack[0]+(p[1]-cz)*crack[1]);
      pieces=[clip(poly,p=>line(p)-.055),clip(poly,p=>-line(p)-.055)];
    }
    for(const [side,rim] of pieces.entries()){
      const center=rim.reduce((c,p)=>[c[0]+p[0]/rim.length,c[1]+p[1]/rim.length],[0,0]);
      const [dx,dz]=dirs[(j+2*r+side)%dirs.length],core=heights[r][j]/100-(side?.014:0);
      // Slight lean follows the flag as a plane. Seven- to fifteen-millimetre
      // settlement at opposite edges avoids the appearance of a raised grate.
      const yTop=p=>3+core+dx*(p[0]-cx)*.0024+dz*(p[1]-cz)*.0018;
      const top=rim.map(p=>inset(p,center,.16));
      const C=vertex(center,yTop(center));
      for(let k=0;k<rim.length;k++){
        const l=(k+1)%rim.length,pt=top[k],qt=top[l],pb=rim[k],qb=rim[l];
        const A=vertex(pt,yTop(pt)),B=vertex(qt,yTop(qt));
        // Only the lower bevel samples the darker native mortar. The upper
        // face keeps the original 1:1 UV, including wear and chipped stamps.
        const low=p=>vertex(p,3.009,[p[0],3490.5]);
        tri(C,A,B);tri(A,low(pb),low(qb));tri(A,low(qb),B);
      }
    }
  }
  return {name:'r277-dorm08-paving',pos:new Float32Array(pos),normal:new Float32Array(normal),
    uv:new Float32Array(uv),idx:new Uint32Array(idx),color:[1,1,1],
    tiledAsset:groundAsset,tiledView:'angled',tiledTextureMode:2,tiledMaterial:1,tiledCastShadow:false};
}
