// Local registered materials sample the existing exterior mesh. Navigation
// ground height is independent from the authored horizontal render surfaces.
export const R277_URL='ember-campus/terrain-r277/';
export const GROUND_HEIGHT_BAND=Object.freeze([2.97,3.23]);
export const GROUND_UP=.95;
export const groundSurfaceName=name=>name==='grass'||name==='stone'||name==='paving';

function finiteBounds(values){
  return Array.isArray(values)&&values.length===4&&values.every(Number.isFinite)&&values[0]<values[2]&&values[1]<values[3];
}

export function prepareGroundMaterial(source,width,height,rgba){
  if(source.format!=='ember-local-ground-material/v1'||source.mapRevision!=='R277'||!finiteBounds(source.worldXZ)||!finiteBounds(source.cropPx))throw Error('食堂地面配准无效');
  if(width!==source.cropPx[2]-source.cropPx[0]||height!==source.cropPx[3]-source.cropPx[1]||
      !ArrayBuffer.isView(rgba)||rgba.BYTES_PER_ELEMENT!==1||rgba.length!==width*height*4)throw Error('食堂地面纹理尺寸不符');
  const [x0,z0,x1,z1]=source.worldXZ;
  return {width,height,rgba:new Uint8Array(rgba.buffer,rgba.byteOffset,rgba.byteLength),bounds:[x0,z0,x1,z1],scale:[1/(x1-x0),1/(z1-z0)]};
}

export async function loadGroundMaterial(baseUrl='/'){
  const directory=baseUrl+R277_URL;
  const [manifest,texture]=await Promise.all([fetch(directory+'ground-patch.json'),fetch(directory+'ground-patch.png')]);
  if(!manifest.ok||!texture.ok)throw Error('食堂地面纹理未载入');
  const source=await manifest.json();
  const bitmap=await createImageBitmap(await texture.blob(),{premultiplyAlpha:'none',colorSpaceConversion:'none'});
  try{
    const canvas=document.createElement('canvas');
    canvas.width=bitmap.width;
    canvas.height=bitmap.height;
    const context=canvas.getContext('2d',{willReadFrequently:true});
    context.drawImage(bitmap,0,0);
    return prepareGroundMaterial(source,bitmap.width,bitmap.height,context.getImageData(0,0,bitmap.width,bitmap.height).data);
  } finally { bitmap.close(); }
}

export function groundTexel(terrain,x,z){
  const [x0,z0,x1,z1]=terrain.bounds;
  if(x<x0||x>=x1||z<z0||z>=z1)return -1;
  const column=Math.min(terrain.width-1,Math.floor((x-x0)*terrain.scale[0]*terrain.width));
  const row=Math.min(terrain.height-1,Math.floor((z-z0)*terrain.scale[1]*terrain.height));
  return 4*(row*terrain.width+column);
}

export function groundTriangle(terrain,name,pos,normal,a,b,c){
  if(!terrain||!groundSurfaceName(name))return false;
  const [x0,z0,x1,z1]=terrain.bounds,[lo,hi]=GROUND_HEIGHT_BAND;
  if([a,b,c].some(i=>pos[i+1]<lo||pos[i+1]>=hi||normal[i+1]<=GROUND_UP))return false;
  return Math.max(pos[a],pos[b],pos[c])>=x0&&Math.min(pos[a],pos[b],pos[c])<x1&&
    Math.max(pos[a+2],pos[b+2],pos[c+2])>=z0&&Math.min(pos[a+2],pos[b+2],pos[c+2])<z1;
}
