import {makeFixturePicker} from './tiled-raised-pick.js';

// These are labels on the gallery, not an inventory, quest or building order.
const captions={
  576:['植物图展板','叶脉还看得清。锌檐西端钉着一小块补片。'],
  577:['声波展板','波形下方的金属压条已经磨亮了。'],
  578:['模块草图展板','三道背肋撑着草图，东端的雨檐补过一次。'],
  579:['破损展板','左下纸角卷了起来，右边的雨檐也折了。'],
  580:['西侧讲解台','一页讲稿压在挡边里，左上角卡着铁夹。'],
  581:['东侧讲解台','讲稿右上角还夹着，台面朝庭院斜下去。'],
  705:['叶纹挂旗','三道扣环还挂在横杆上，布边已经抽丝。'],
  706:['声波挂旗','布褶很深，波纹隐进反面的旧染色里。'],
  707:['模块挂旗','右边缺了一小截，最下端只剩一缕线。'],
};

// Non-shadow atlas pixels on the north plan, in crop coordinates.
// Each row: first y, then one or more half-open x runs. A tear lets a
// pointer through; no transparent corner claims a neighbouring sheet.
const board=[[0,11,64],[1,10,66],[2,8,67],[3,7,69],[4,6,71],[5,4,72],[6,3,74],[22,3,73],
  [38,3,72],[39,3,71],[40,3,70],[41,3,69],[42,3,68],[43,9,13,62,66],[50,5,17,58,70],[53]];
const desk=[[0,10,21],[1,9,32],[2,8,33],[3,7,34],[4,6,35],[5,5,36],[6,4,37],[7,3,38],
  [8,3,39],[9,3,40],[10,4,39],[12,4,38],[14,4,37],[16,5,36],[18,5,35],[19,9,35],
  [24,9,36],[26,8,36],[27,8,35],[31,8,34],[34,8,33],[38,8,32],[40]];
const flag=[[0,0,38],[12,0,37],[27,0,38],[29,0,1,9,38],[30,12,18,22,27,30,38],
  [31,16,17,24,25,30,35],[32,31,32]];

function printed({pixelRect:[l,t,w,h],source:{gid}},x,y){
  const u=x-l,v=y-t;
  if(u<0||v<0||u>=w||v>=h)return false;
  const rows=gid===15050?desk:gid>=15147?flag:board;
  const run=rows.findLast(row=>v>=row[0]);
  for(let i=1;i<run.length;i+=2)if(u>=run[i]&&u<run[i+1])return true;
  return false;
}

export function makeGalleryPicker(fixtures){
  // The art builders register a sprite only after its TMX layer, ID, GID,
  // trim and actual foot match. Never infer a fixture from BLOCK alone.
  const parts=fixtures.map(({sprite,groups,pads})=>{
    const [name,note]=captions[sprite.id];
    return {obj:{id:sprite.id,name,note},sprite,groups,pads};
  });
  const pick=makeFixturePicker(parts);
  const plan=parts.map(({obj,sprite,pads})=>({obj,sprite,pads})).sort((a,b)=>b.obj.id-a.obj.id);
  function foot(x,y,angled){
    for(const {obj,sprite,pads} of plan){
      if(!angled&&printed(sprite,x,y))return obj;
      // The native pin lies between the two shoes on a hanging banner.
      // Preserve that pixel, not a selection rectangle over the open air.
      const [cx,cy]=sprite.footPx;
      if(Math.abs(x-cx)<=.5&&Math.abs(y-cy)<=.5)return obj;
      if(angled&&pads.some(([l,t,r,b])=>x>=l&&x<r&&y>=t&&y<b))return obj;
    }
  }
  return {tiledView:'angled',pick,foot};
}
