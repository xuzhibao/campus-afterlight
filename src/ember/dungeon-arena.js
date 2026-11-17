import {createWorldData} from '../world-data.js';

// Keep the archive geometry. Only project metres into the original simulation's
// coordinate system; a legacy checkpoint must not be stretched or restarted.
export function createDungeonArena(campus,nav,meta){
 const transform=meta.recommendedTransform,scale=transform?.scale,offset=transform?.position;
 if(!Number.isFinite(scale)||scale<=0||!Array.isArray(offset)||offset.length!==3||!offset.every(Number.isFinite))throw Error('副本坐标投影无效，未准备或扣票。');
 const model={center:[0,3.25,0],triangles:campus.triangles,groups:campus.groups.map(group=>{
  const pos=new Float32Array(group.pos.length);
  for(let i=0;i<pos.length;i++)pos[i]=group.pos[i]*scale+offset[i%3]+(i%3===1?3.25:0);
  return{...group,pos};
 })};
 // Merge identical horizontal grid spans vertically; never rasterize a new map
 // from a screenshot or maintain a second hand-drawn collision layout.
 const rectangles=[];let previous=new Map();
 for(let z=0;z<nav.height;z++){
  const row=new Map();
  for(let x=0;x<nav.width;){
   if(!nav.grid[z*nav.width+x]){x++;continue;}
   const start=x;while(x<nav.width&&nav.grid[z*nav.width+x])x++;
   const key=start+':'+x,existing=previous.get(key);
   if(existing){existing.z1=z+1;row.set(key,existing);}
   else{const r={x0:start,x1:x,z0:z,z1:z+1};rectangles.push(r);row.set(key,r);}
  }
  previous=row;
 }
 const collisionRectangles=rectangles.map(r=>({worldXZ:[(nav.origin[0]+r.x0*nav.cell)*scale+offset[0],(nav.origin[1]+r.z0*nav.cell)*scale+offset[2],(nav.origin[0]+r.x1*nav.cell)*scale+offset[0],(nav.origin[1]+r.z1*nav.cell)*scale+offset[2]]}));
 const stadium=meta.buildings.find(b=>b.id==='stadium')?.worldBounds;
 if(!stadium)throw Error('原运动场坐标缺失，未准备或扣票。');
 const spawn=[(stadium.min[0]+stadium.max[0])/2,0,(stadium.min[2]+stadium.max[2])/2];
 if(collisionRectangles.length>20000)throw Error('新校园碰撞超出副本快照上限，未准备或扣票。');
 const data=createWorldData({...meta,collisionRectangles,suggestedSpawn:{world:spawn}}),legacy=createWorldData(meta);
 const mechanics={kind:'dungeon',terminals:[],hazards:[]};data.mechanics=mechanics;legacy.mechanics=mechanics;
 const source=meta.buildings.find(b=>b.id==='stadium').bounds;
 return{version:1,model,data,legacy,servicePoint:{x:(source.min[0]+source.max[0])/2,z:source.max[2]+nav.cell*3}};
}
