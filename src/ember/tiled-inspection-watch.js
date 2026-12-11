// A watch belongs to the fixed building framing, never to a save or to a map pin.
export function buildingWatch(){
 let focus=null, x=0,z=0, pending=false;
 const end=()=>{focus=null;pending=false;};
 function begin(target){focus=target;[x,,z]=target;pending=false;}
 function update(rig,player,outdoors,contact=false){
  if(!focus)return false;
  if(!outdoors||rig.follow||rig.target!==focus||focus[0]!==x||focus[2]!==z){end();return false;}
  // Clip the full standing silhouette, including its shoulders, not just the foot.
  const {clientWidth:w,clientHeight:h}=rig.canvas;
  const foot=rig.project([player.x,3.25,player.z]),head=rig.project([player.x,6.1,player.z]);
  const pad=.9*h/rig.height;
  const outside=foot.x+pad<0||foot.x-pad>=w||Math.max(foot.y,head.y)+pad<0||Math.min(foot.y,head.y)-pad>=h;
  if(!outside)pending=false;else if(contact)pending=true;
  return pending;
 }
 return {begin,end,update};
}

export function returnKey(event){
 return event.code==='KeyU'&&!event.isComposing&&event.keyCode!==229&&!event.repeat&&
  !event.metaKey&&!event.altKey&&!event.ctrlKey&&!event.shiftKey&&
  !event.target?.isContentEditable&&!event.target?.closest?.('input,select,textarea,[role=textbox],.win:not([data-win=buildings]),#menu,#dialog,#pause-menu,#start-screen');
}
