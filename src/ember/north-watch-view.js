import {NORTH_ROAD} from './north-watch.js';
import {atlasLens} from './campus-atlas.js';

const pitch=.42;

// Looking at the six windows borrows a south elevation. A deliberate
// rotation after inspection takes precedence over the old patrol bearing.
export function northPatrolLens(rig,saved){
 return saved&&rig.yaw===0&&rig.pitch===pitch?saved:null;
}

export function inspectNorthGlass(rig,glass,angles,card,previous){
 const patrol=northPatrolLens(rig,previous)??atlasLens(rig,rig.follow?'follow':'');
 const {clientWidth:w,clientHeight:h}=rig.canvas;
 const point=NORTH_ROAD[3],x=point.x+6,z=point.z+8;
 // Project the real receiver bounds outside the task slip and beneath
 // the camera controls' shadow. Leave the window material untouched.
 const room=Math.max(84,card.left-w/2-24);
 let height=Math.max(68,84*h/Math.max(256,w-445)),y=8;
 for(let i=0;i<glass.pos.length;i+=3)height=Math.max(height,(glass.pos[i]-x)*h/room);
 const safe=(h/2-angles.bottom-32)*height/h;
 for(let i=0;i<glass.pos.length;i+=3){
  y=Math.max(y,glass.pos[i+1]-(safe+(glass.pos[i+2]-z)*Math.sin(pitch))/Math.cos(pitch));
 }
 rig.follow=false;rig.yaw=0;rig.pitch=pitch;
 rig.height=height;rig.target=[x,y,z];rig.update();
 return patrol;
}
