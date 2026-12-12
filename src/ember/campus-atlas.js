// Keep the original 6% breathing room whenever the north sheet fits. On
// squarer displays reduce the orthographic scale, never crop or warp a tile.
export function campusAtlasFrame([x0,z0,x1,z1],{clientWidth:w,clientHeight:h},rail){
 const width=x1-x0,depth=z1-z0;
 const height=Math.max(1.06*depth,1.06*width*h/w,width*h/(w-2*rail));
 return {target:[(x0+x1)/2,3.25,(z0+z1)/2],height,gutter:(w-width*h/height)/2};
}

// The reference sheet borrows north, not the patrol's lens. Remember no
// coordinates: a moving survivor is reacquired at their current position.
export function atlasLens(rig,mode){
 return {mode,height:rig.height,yaw:rig.yaw,pitch:rig.pitch};
}

export function returnFromAtlas(rig,lens,mode,anchor){
 rig.follow=mode==='follow';
 rig.target=[anchor.x,4,anchor.z];
 rig.height=lens?.mode===mode?lens.height:mode==='south'?150:86;
 if(mode==='south'&&lens?.mode!=='south')return rig.setAnglePreset('dimetric');
 if(lens){
  rig.yaw=lens.yaw;rig.pitch=lens.pitch;
 }
 rig.update();
}
