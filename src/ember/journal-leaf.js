// The original desk position is a preference, not a permanent clamp. Fitting
// a narrow screen must not rewrite the reader's wide-screen layout.
export const journalDesk={x:100,y:200,w:430,h:335};
const inset=8;

export function journalPlacement({x,y,w,h},width,height,chest){
 const top=Math.max(inset,Math.min(y,height-h-inset));
 const rail=chest.right+inset;
 const beside=top+h+inset>chest.top&&width-rail-inset>=300;
 const start=beside?rail:inset;
 const span=Math.min(Math.max(300,w),width-start-inset);
 return {x:Math.max(start,Math.min(x,width-span-inset)),y:top,w:span,beside};
}

export function fitJournal(win,chest,place){
 const {style}=win;
 const size={x:parseFloat(style.left),y:parseFloat(style.top),...place,
  w:parseFloat(style.width),h:win.getBoundingClientRect().height};
 const page=journalPlacement(size,innerWidth,innerHeight,chest.getBoundingClientRect());
 style.maxWidth=page.w+'px';
 style.left=page.x+'px';
 style.top=page.y+'px';
 win.toggleAttribute('data-beside-rig',page.beside);
}

// The leaf itself stays mounted during live writes. Keep the first visible
// entry at its original offset when another receipt arrives above it.
const rowsBySheet=new WeakMap();
export function writeJournal(body,role,action,line,tiled){
 let sheet=body.querySelector('.sheet');
 if(!sheet){
  sheet=document.createElement('div');
  sheet.className='sheet';
  if(tiled){
   sheet.tabIndex=0;
   sheet.setAttribute('role','region');
   sheet.setAttribute('aria-label','角色记录与场景操作');
  }
  body.append(sheet);
 }
 const rows=[...role,...action],previous=rowsBySheet.get(sheet);
 const scroll=sheet.scrollTop;
 let anchor=-1,offset;
 if(scroll>0&&previous){
  const top=sheet.getBoundingClientRect().top;
  const entries=sheet.querySelectorAll('.logentry');
  for(let i=0;i<entries.length;i++){
   const box=entries[i].getBoundingClientRect();
   if(box.bottom<=top)continue;
   anchor=rows.indexOf(previous[i]);
   offset=box.top-top;
   break;
  }
 }
 sheet.innerHTML='<div class="sectionlabel">角色记录</div>'+role.map(line).join('')+
  '<div class="sectionlabel">场景与操作</div>'+action.map(line).join('');
 rowsBySheet.set(sheet,rows);
 if(anchor<0)sheet.scrollTop=scroll;
 else sheet.scrollTop+=sheet.querySelectorAll('.logentry')[anchor].getBoundingClientRect().top-sheet.getBoundingClientRect().top-offset;
 return sheet;
}

// The book never pauses the campus. Space scrolls the page or activates a
// native button here; elsewhere it keeps its usual field command.
export function journalKey(e,win){
 if(!win.contains(e.target))return false;
 if(e.code==='Space'||e.code==='Enter'){
  if(e.repeat&&e.target.closest('button'))e.preventDefault();
  return true;
 }
 if(e.code!=='Tab')return false;
 const stops=[...win.querySelectorAll('button:enabled,.sheet')].filter(item=>item.getClientRects().length);
 const index=stops.indexOf(e.target);
 e.preventDefault();
 stops[(index+(e.shiftKey?-1:1)+stops.length)%stops.length].focus({preventScroll:true});
 return true;
}
