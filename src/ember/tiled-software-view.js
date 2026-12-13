// Tiled batches merge distant buildings by material. Keep their original
// index order (including equal-depth ties), but reject runs wholly outside
// one of the four orthographic edges before projecting individual triangles.
const STRIDE=64*3;
const bounds=new WeakMap();

function runs(group){
  let boxes=bounds.get(group);
  if(boxes)return boxes;
  const {pos,idx}=group;
  boxes=new Float64Array(Math.ceil(idx.length/STRIDE)*6);
  for(let i=0,k=0;i<idx.length;i+=STRIDE,k+=6){
    let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity,n=Infinity,f=-Infinity;
    const end=Math.min(i+STRIDE,idx.length);
    for(let j=i;j<end;j++){
      const p=3*idx[j],x=pos[p],y=pos[p+1],z=pos[p+2];
      l=Math.min(l,x);r=Math.max(r,x);
      b=Math.min(b,y);t=Math.max(t,y);
      n=Math.min(n,z);f=Math.max(f,z);
    }
    boxes[k]=l;boxes[k+1]=r;boxes[k+2]=b;
    boxes[k+3]=t;boxes[k+4]=n;boxes[k+5]=f;
  }
  bounds.set(group,boxes);
  return boxes;
}

function intersects(boxes,k,m){
  // Select the two extreme corners along each camera axis. Keep touching
  // boxes and leave the exact pixel-centre and depth decisions to raster().
  for(let axis=0;axis<2;axis++){
    const x=m[axis],y=m[4+axis],z=m[8+axis],d=m[12+axis];
    const min=x*boxes[k+(x<0?1:0)]+y*boxes[k+(y<0?3:2)]+z*boxes[k+(z<0?5:4)]+d;
    const max=x*boxes[k+(x<0?0:1)]+y*boxes[k+(y<0?2:3)]+z*boxes[k+(z<0?4:5)]+d;
    if(min>1.000001||max< -1.000001)return false;
  }
  return true;
}

// Cover runs are measured from the original first index. A clipped view
// may start halfway through a mixed roof/ground batch.
function sliceBatch(g,start,end){
  const slice={...g,idx:g.idx.subarray(start,end)};
  if(g.tiledCoverRuns){
    slice.tiledCoverRuns=[];
    for(const [first,count,mark] of g.tiledCoverRuns){
      const lo=Math.max(start,first),hi=Math.min(end,first+count);
      if(lo<hi)slice.tiledCoverRuns.push([lo-start,hi-lo,mark]);
    }
  }
  return slice;
}

export function tiledSoftwareView(source,m,previous){
  if(previous?.source===source&&previous.matrix.every((v,i)=>v===m[i]))return previous;
  const groups=[];
  for(const g of source){
    // Billboards expand along camera right after picking their footing.
    if(g.tiledView!=='angled'||g.billboard||!g.idx||g.idx.length<STRIDE){
      groups.push(g);continue;
    }
    const boxes=runs(g);
    let start=-1;
    for(let k=0,i=0;k<boxes.length;k+=6,i+=STRIDE){
      if(intersects(boxes,k,m)){
        if(start<0)start=i;
      }else if(start>=0){
        groups.push(sliceBatch(g,start,i));
        start=-1;
      }
    }
    if(start>=0)groups.push(start===0?g:sliceBatch(g,start,g.idx.length));
  }
  return {source,matrix:m.slice(),groups};
}
