// A cup or sloping rib can project clear of its building on the far side.
// Index just the parts outside the existing selection boxes, before material
// batching. A ray through open air between struts must still reach the ground.
export function makeRaisedPicker(groups,buildings){
 const wings=buildings.map(target);
 for(const {pos,idx} of groups){
  for(let i=0;i<idx.length;i+=3){
   const a=3*idx[i],b=3*idx[i+1],c=3*idx[i+2];
   const x=(pos[a]+pos[b]+pos[c])/3,z=(pos[a+2]+pos[b+2]+pos[c+2])/3;
   const wing=wings.find(({obj:{bounds:[l,n,r,s]}})=>x>=l-1e-5&&x<=r+1e-5&&z>=n-1e-5&&z<=s+1e-5);
   if(!wing)continue;
   const [l,n,r,s]=wing.obj.bounds;
   if([a,b,c].every(j=>pos[j+1]<=wing.obj.h+5&&pos[j]>=l&&pos[j]<=r&&pos[j+2]>=n&&pos[j+2]<=s))continue;
   indexFace(wing,pos,a,b,c);
  }
 }
 return trianglePicker(wings);
}

// Keep each owner's triangles together before GPU batching mixes materials.
// Unlike the roof extension, every face of a stand-alone fixture participates.
export function makeFixturePicker(fixtures){
 const bins=fixtures.map(({obj,groups})=>{
  const bin=target(obj);
  for(const {pos,idx} of groups)for(let i=0;i<idx.length;i+=3)
   indexFace(bin,pos,3*idx[i],3*idx[i+1],3*idx[i+2]);
  return bin;
 });
 return trianglePicker(bins);
}
function target(obj){
 return {obj,min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity],faces:[]};
}
function indexFace(wing,pos,a,b,c){
 for(const j of [a,b,c])for(let k=0;k<3;k++){
    wing.min[k]=Math.min(wing.min[k],pos[j+k]);wing.max[k]=Math.max(wing.max[k],pos[j+k]);
 }
 for(const j of [a,b,c])for(let k=0;k<3;k++)wing.faces.push(j===a?pos[j+k]:pos[j+k]-pos[a+k]);
}
function trianglePicker(wings){
 for(const w of wings)w.faces=Float32Array.from(w.faces);
 return function pick(origin,direction,nearest=Infinity){
  const [dx,dy,dz]=direction;
  let owner;
  for(const {obj,min,max,faces:f} of wings){
   let lo=0,hi=nearest;
   for(let k=0;k<3;k++){
    const d=direction[k],o=origin[k];
    if(Math.abs(d)<1e-10){
     if(o<min[k]||o>max[k]){hi=-1;break;}
    }else{
     const a=(min[k]-o)/d,b=(max[k]-o)/d;
     lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));
    }
   }
   if(hi+1e-7<lo)continue;
   // Double-sided ray / triangle test. Each face stores vertex A and the
   // two edge vectors AB, AC, keeping pointer moves allocation-free here.
   for(let i=0;i<f.length;i+=9){
    const ex=f[i+3],ey=f[i+4],ez=f[i+5],gx=f[i+6],gy=f[i+7],gz=f[i+8];
    const px=dy*gz-dz*gy,py=dz*gx-dx*gz,pz=dx*gy-dy*gx,det=ex*px+ey*py+ez*pz;
    if(Math.abs(det)<1e-10)continue;
    const tx=origin[0]-f[i],ty=origin[1]-f[i+1],tz=origin[2]-f[i+2];
    const u=(tx*px+ty*py+tz*pz)/det;
    if(u< -1e-7||u>1+1e-7)continue;
    const qx=ty*ez-tz*ey,qy=tz*ex-tx*ez,qz=tx*ey-ty*ex;
    const v=(dx*qx+dy*qy+dz*qz)/det;
    if(v< -1e-7||u+v>1+1e-7)continue;
    const t=(gx*qx+gy*qy+gz*qz)/det;
    if(t>=0&&t<nearest){nearest=t;owner=obj;}
   }
  }
  return owner;
 };
}
