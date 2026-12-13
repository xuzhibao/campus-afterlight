import {BLOCKED,tiledFootFree,worldFromPixel} from './tiled-campus.js';

// R277: two one-tile-deep light wells have their own walkable bottoms,
// but no connection to the campus. Never route a roof click into them.
// Four public viewing points: stepped south wall, north gap, west and east walks.
const pads=[[1520,1430.4],[1488,976],[1072,1168],[1968,1264]].map(([u,v])=>{
 const [x,z]=worldFromPixel(u,v);return [x,3.25,z];
});
const index=(nav,x,z)=>Math.floor((z-nav.origin[1])/nav.cell)*nav.width+Math.floor((x-nav.origin[0])/nav.cell);
const yards=new WeakMap();
function publicCells(nav){
 if(yards.has(nav))return yards.get(nav);
 const {width:w,height:h,grid}=nav,open=new Uint8Array(w*h);
 const queue=[index(nav,pads[0][0],pads[0][2])];
 open[queue[0]]=1;
 for(let k=0;k<queue.length;k++){
  const i=queue[k];
  for(const j of [i-w,i+w,i-1,i+1]){
   if(open[j]||!(grid[j]<BLOCKED)||Math.abs(i%w-j%w)>1)continue;
   open[j]=1;queue.push(j);
  }
 }
 yards.set(nav,open);
 return open;
}

export function buildingWalkTarget(nav,b,player){
 if(b.clusterId!=='teaching-south'||b.playableInterior)return b.entrance;
 const open=publicCells(nav);
 if(!open[index(nav,player.x,player.z)])return null;
 const [x,,z]=b.entrance;
 if(open[index(nav,x,z)])return b.entrance;
 const distance=([x,,z])=>(x-player.x)**2+(z-player.z)**2;
 return pads.filter(([x,,z])=>open[index(nav,x,z)]&&tiledFootFree(nav,x,z))
  .reduce((best,p)=>!best||distance(p)<distance(best)?p:best,null);
}

// Follow only the public cell sharing an edge with the original stepped wall.
// Include the slow paving by the south recess. The forecourt is further out.
export function southTeachingWalk(world,p){
 const {nav}=world,{origin,cell,width,grid}=nav;
 const x=Math.floor((p.x-origin[0])/cell),z=Math.floor((p.z-origin[1])/cell);
 if(x<32||x>61||z<30||z>45||!tiledFootFree(nav,p.x,p.z)||!publicCells(nav)[z*width+x])return;
 const building=world.getBuilding('r277-visual-teaching-south-front-1');
 if(!building||building.playableInterior)return;
 const wall=(i,j)=>i>=33&&i<=60&&j>=31&&j<=44&&grid[j*width+i]===BLOCKED;
 const side=z<=32&&wall(x,z+1)?'北侧':z>=42&&wall(x,z-1)?'南侧':
  wall(x+1,z)?'西侧':wall(x-1,z)?'东侧':'';
 if(side)return {building,label:building.name+' · '+side};
}
