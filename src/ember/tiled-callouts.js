// World tags use a bottom-centre anchor in CSS pixels. Keep the projected
// anchor intact (it is also the survey point for the station lamp). Only the
// printed tag can move, never its world target or the camera.
const GAP=4;
const hits=(box,r)=>box.left<r.right+GAP&&box.right>r.left-GAP&&
 box.top<r.bottom+GAP&&box.bottom>r.top-GAP;

// Test projected anchors, not last frame's moving box. An extra 12px on
// release stops a step, small wheel tick or camera sway from pulsing labels.
export function foldCallout(tag,neighbours,follow,folded){
 if(!tag.kind||tag.active)return false;
 if(tag.kind==='survivor'&&follow)return true;
 const slack=folded?12:0;
 return neighbours.some(n=>n!==tag&&(n.rank>=4||n.kind)&&
  Math.abs(n.x-tag.x)<156+slack&&Math.abs(n.y-tag.y)<68+slack);
}

export function calloutSlot({x,y,width,height,rank,venue,aside},occupied,screen){
 // At compact widths, an access stamp can clear the camera rack by up
 // to one glyph horizontally. Keep its measured baseline and roof anchor.
 // A short service name may tuck beside the chevron by one glyph.
 // Keep the action, danger and survivor pins inside their own columns.
 const half=width/2,side=aside?half+12:rank?Math.min(54,half-3):venue?Math.min(16,half-3):0;
 // When orbiting past a site, the survivor also clears the head reserve.
 // A short name that would need to float two rows above its owner
 // yields its space. An explicit selection still uses the full plate.
 const rise=aside?height:rank?height*2+GAP*(rank===5?5:3):0;
 const xs=[x],ys=[y];
 // Only compare nearby edges. Do not float a sign under its actor, into
 // another street, or to the edge of the screen when its anchor goes away.
 for(const r of occupied){
  if(r.right+GAP<x-half-side||r.left-GAP>x+half+side||
     r.bottom+GAP<y-height-rise||r.top-GAP>y)continue;
  const west=r.left-GAP-half,east=r.right+GAP+half,above=r.top-GAP;
  if(Math.abs(west-x)<=side)xs.push(west);
  if(Math.abs(east-x)<=side)xs.push(east);
  if(above<y&&above>=y-rise)ys.push(above);
 }
 let best=null,cost=Infinity;
 for(const bottom of ys)for(const cx of xs){
  const dx=cx-x,dy=bottom-y,d2=dx*dx+dy*dy*(aside?2:1);
  if(d2>=cost)continue;
  const box={left:cx-half,right:cx+half,top:bottom-height,bottom};
  if(box.left<GAP||box.right>screen.width-GAP||box.top<GAP||box.bottom>screen.height-GAP||
     occupied.some(r=>hits(box,r)))continue;
  best={box,dx,dy};cost=d2;
  if(!d2)return best;
 }
 return best;
}

// Keep the pointer and its pick ray fixed. The slip opens above the cursor
// or on its left when the usual lower-right position would cover the walk.
export const HOVER_GAP=14;
export function worldHoverBox({left,top,width,height},occupied,screen){
 const west=left-width-2*HOVER_GAP,above=top-height-2*HOVER_GAP;
 const box=(x,y)=>({left:x,top:y,right:x+width,bottom:y+height});
 const original=box(left,top);
 const slots=[original,box(left,above),box(west,top),box(west,above)].filter(r=>
  r.left>=GAP&&r.top>=GAP&&r.right<=screen.width-GAP&&r.bottom<=screen.height-GAP);
 return slots.find(r=>!occupied.some(o=>hits(r,o)))??slots[0]??original;
}

const obstacles='#brand,#location,#toolrail,#clock,#views,#camera-angles,#tutorial-hud,#compass,#moodlerail,#quest-tracker,#causal-hud,#bottomhud,#footer,#queue,#edge-prompt,#toast.show,#world-hover,.win:not(.hidden)';
const sites='#grid-site-label:not(.hidden),#aid-site-label:not(.hidden),#field-note-label:not(.hidden)';

export function arrangeTiledCallouts(tags,rig,player,protectedLamp=null){
 for(const el of document.querySelectorAll(sites)){
  el.style.display='';
  tags.push({el,x:parseFloat(el.style.left),y:parseFloat(el.style.top),rank:6});
 }
 if(!tags.length)return;
 for(const tag of tags){
  if(!tag.kind)continue;
  const folded=foldCallout(tag,tags,rig.follow,tag.el.hasAttribute('data-folded'));
  tag.el.toggleAttribute('data-folded',folded);
  tag.folded=folded;
  tag.aside=folded&&tag.kind==='service';
 }
 // One measure phase after text, font size and projected anchors have been
 // updated. This includes badge icons, borders and multi-scale CJK glyphs.
 const occupied=protectedLamp?[protectedLamp]:[];
 let hover;
 for(const el of document.querySelectorAll(obstacles)){
  const box=el.getBoundingClientRect();
  if(!box.width||!box.height||getComputedStyle(el).visibility!=='visible')continue;
  if(el.id==='world-hover')hover={el,width:box.width,height:box.height};
  else occupied.push(box);
 }
 const screen={width:rig.canvas.clientWidth,height:rig.canvas.clientHeight};
 const foot=rig.project([player.x,3.25,player.z]),head=rig.project([player.x,5.85,player.z]);
 const radius=Math.max(5,screen.height/rig.height);
 occupied.push({left:foot.x-radius,right:foot.x+radius,top:head.y-radius,bottom:foot.y+radius});
 for(const tag of tags){
  const box=tag.el.getBoundingClientRect();
  tag.width=box.width;tag.height=box.height;tag.venue=tag.el.dataset.venue;
 }
 if(hover){
  const {el,width,height}=hover;
  // Read the pointer's original offset, never the previous frame's slip.
  const left=parseFloat(el.style.left),top=parseFloat(el.style.top);
  const rect=worldHoverBox({left,top,width,height},occupied,screen);
  const dx=rect.left-left,dy=rect.top-top;
  el.style.translate=dx||dy?dx+'px '+dy+'px':'';
  occupied.push(rect);
 }
 placeTiledCallouts(tags,occupied,screen);
 for(const {el,slot,width,height} of tags){
  if(!width||!height)continue;
  if(!slot){el.style.display='none';continue;}
  el.style.translate=slot.dx||slot.dy?slot.dx+'px '+slot.dy+'px':'';
 }
}

export function placeTiledCallouts(tags,occupied,screen){
 // A relay seen from behind can project onto the survivor. If the site
 // still fits, keep the chevron pointing at the head, not at the sign.
 const hero=tags.find(t=>t.kind==='survivor'&&t.folded&&t.width&&t.height);
 const tip=hero&&calloutSlot(hero,occupied,screen);
 // Exact action sites first, then the survivor and immediate threats;
 // services and vehicles may take a nearby open lane. General landmarks
 // stay at the survey position or yield to more important instructions.
 // Only the first unobstructed wing of a named complex prints a sign.
 // The separate A/B grandstand plates have their own identities.
 const printed=new Set();
 for(const tag of tags.sort((a,b)=>b.rank-a.rank)){
  tag.slot=null;
  if(!tag.width||!tag.height||(tag.venue&&printed.has(tag.venue)))continue;
  const keepTip=tip&&tag.rank===6;
  tag.slot=keepTip?calloutSlot(tag,[...occupied,tip.box],screen):null;
  tag.slot??=calloutSlot(tag,occupied,screen);
  if(!tag.slot)continue;
  if(tag.venue)printed.add(tag.venue);
  occupied.push(tag.slot.box);
 }
}
