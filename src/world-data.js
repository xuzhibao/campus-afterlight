export function createWorldData(meta){
  const obstacles=meta.collisionRectangles.map((r,i)=>{const[a,b,c,d]=r.worldXZ;return{id:`building-${i}`,x:(a+c)/2,z:(b+d)/2,w:c-a,d:d-b};});
  const free=(x,z,r=2)=>!obstacles.some(o=>Math.abs(x-o.x)<o.w/2+r&&Math.abs(z-o.z)<o.d/2+r);
  const closestFree=(x,z)=>{if(free(x,z))return{x,z};for(let radius=2;radius<25;radius+=2)for(let i=0;i<16;i++){const a=i/16*Math.PI*2,px=x+Math.sin(a)*radius,pz=z+Math.cos(a)*radius;if(free(px,pz))return{x:px,z:pz};}return{x:0,z:-38.73};};
  const lootSites=[['广场应急箱',-4,-38],['教学区医疗箱',13,-43],['运动场补给',-17,28],['活动中心工具箱',26,-15],['宿舍区储备',15,69],['旧门卫补给',-35,54],['林荫道急救箱',-30,-23],['南侧后勤箱',-5,64]].map(([name,x,z],i)=>({id:`loot-${i}`,name,...closestFree(x,z)}));
  const destructibles=[['crate',2,-35],['barricade',-7,-38],['crate',7,-30],['barricade',-20,-22],['crate',-19,26],['crate',-31,50],['barricade',5,59],['crate',18,67],['barricade',24,-23],['crate',28,-12],['crate',-35,-52],['barricade',-20,9]].map(([type,x,z],i)=>({id:`prop-${i}`,type,...closestFree(x,z),hp:type==='crate'?40:65,w:type==='crate'?1.3:2.6,d:type==='crate'?1.3:.45}));
  const kinds=['supply','medical','food','tools','food','tools','medical','tools'];
  lootSites.forEach((site,i)=>site.kind=kinds[i]);
  return{obstacles,lootSites,destructibles,spawn:{x:meta.suggestedSpawn?.world?.[0]??0,z:meta.suggestedSpawn?.world?.[2]??-38.73}};
}
