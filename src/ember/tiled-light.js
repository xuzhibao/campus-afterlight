import {STAND_A_ID,standAFeet} from './tiled-look-stand-a.js';
import {STAND_B_ID,westStandFeet} from './tiled-look-stand-b.js';
import {eastTreePlanting,eastTreeCrowns} from './tiled-look-east-tree-roots.js';
// World-fixed late-afternoon daylight. The colour shell and the shadow
// camera share this exact unit vector; a quarter turn moves only the view.
const sun=[-.645,.754,.125],len=Math.hypot(...sun);
export const R277_SUN=Object.freeze(sun.map(x=>x/len));
export const R277_MATERIAL=Object.freeze({ground:1,stone:2,glass:3,metal:4,wood:5,leaf:6,linen:7});

const clamp01=x=>Math.max(0,Math.min(1,x));
const edgeFade=x=>{const t=clamp01(x);return t*t*(3-2*t);};
export function linearColor(color){return color.map(v=>Math.pow(clamp01(v/255),2.2));}

// Build a bounded, receiver-only contact field from actual stand-ins, rather
// than darkening the whole ground or baking shadows into the approved raster.
export function makeTiledContactField(world,parts=[],worldFromPixel,standBRaised=false,standARaised=false,commandFeet=[]){
 const [x0,z0,x1,z1]=world.bounds, width=352,height=480,dx=(x1-x0)/width,dz=(z1-z0)/height;
 const rgba=new Uint8Array(width*height*4);
 const write=(a,b,c,d,radius,weight,yShape=1)=>{
  const i0=Math.max(0,Math.floor((a-radius-x0)/dx)),i1=Math.min(width-1,Math.floor((c+radius-x0)/dx));
  const j0=Math.max(0,Math.floor((b-radius-z0)/dz)),j1=Math.min(height-1,Math.floor((d+radius-z0)/dz));
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
   const x=x0+(i+.5)*dx,z=z0+(j+.5)*dz;
   const distance=Math.hypot(Math.max(a-x,0,x-c),Math.max(b-z,0,z-d)/yShape);
   const rate=Math.round(255*weight*(1-edgeFade(distance/radius)));
   const n=(j*width+i)*4;
   if(rate>rgba[n])rgba[n]=rate;
  }
 };
 for(const b of world.buildings){
   if(standBRaised&&b.id===STAND_B_ID || standARaised&&b.id===STAND_A_ID){
     const contacts=b.id===STAND_A_ID?standAFeet():westStandFeet();
     for(const [l,n,r,s] of contacts)write(...worldFromPixel(l,n),...worldFromPixel(r,s),1.65,.54);
   }else write(...b.bounds,4.0,b.h>=8?.74:.56);
 }
 for(const [l,n,r,s] of commandFeet)write(...worldFromPixel(l,n),...worldFromPixel(r,s),1.3,.56);
 for(const part of parts.flatMap(eastTreeCrowns)){
  if(part.role!=='canopy'||part.pixelRect[2]>114||part.pixelRect[3]>132)continue;
  const tree=eastTreePlanting(part);
  if(tree){
   // Short, earth-fixed contact where the visible trunk enters the verge.
   // Replace the old bounding-box shadow; never stack both impressions.
   const [x,z]=worldFromPixel(tree.x,tree.z);
   write(x-.10,z-.10,x+.24,z+.06,1.98,.61,.84);
  }else{
   const [x,z]=worldFromPixel(...part.footPx);
   write(x-.1,z-.08,x+.1,z+.08,2.4,.33,.82);
  }
 }
 return {rgba,width,height,bounds:[x0,z0,x1,z1]};
}

export function reliefPatches(meta,images,worldFromPixel){
 const patches=meta?.patches??[];
 if(patches.length>2)throw Error('R277 接触微地形数量超出当前材质槽');
 return patches.map(p=>{
  const [a,b,c,d]=p.boundsPx,image=images[p.file];
  if(!(c>a&&d>b)||!image||image.width!==p.width||image.height!==p.height||p.texelWorld!==.2||
    !(p.maxReliefWorld>=0&&p.maxReliefWorld<=.25))throw Error('R277 微地形图幅与配准不一致');
  return {image,bounds:[...worldFromPixel(a,b),...worldFromPixel(c,d)],height:p.maxReliefWorld};
 });
}

// Positive profiles are opt-in on solid landmark geometry. Exact north
// art, doors, silhouettes, terrain and gameplay objects never inherit it.
export function landmarkWeather(part){
 if(part.role==='inset-opaque-glass')return 2;
 if(part.response==='metal'&&/(?:drip-lip|downpipe|closed-louver|rear-shelter|projecting-eave)/.test(part.role))return 3;
 if(part.response!=='stone')return 0;
 if(/^(?:rear-(?:sill-drip-stone|pipe-foot-stone|patched-infill)|base-plinth|plinth-cap-shadow|window-sill)$/.test(part.role))return 4;
 return /^(?:wall|masonry-pier|end-pier)$/.test(part.role)?1:0;
}
export function landmarkWeatherCode(part){
 const profile=landmarkWeather(part);
 if(!profile)return 0;
 let variant=0;
 for(const c of part.id)variant=(Math.imul(variant,31)+c.charCodeAt(0))>>>0;
 variant%=4;
 const dining=part.id.startsWith('dining-01');
 if(profile===1)variant=1; // never repeat foot/run-off patterns over a full wall
 if(profile===2&&!dining)variant%=2;
 if(profile===3){
  if(/(?:drip-lip|downpipe)/.test(part.role))variant=2;
  else if(variant===2)variant=0;
 }
 if(part.role==='rear-sill-drip-stone')variant=dining?0:3;
 if(part.role==='rear-patched-infill')variant=1;
 if(part.role==='rear-pipe-foot-stone'||part.role==='base-plinth')variant=2;
 const local=/^rear-(?:sill-drip-stone|pipe-foot-stone|patched-infill)$/.test(part.role);
 return profile+variant*4+(local?16:0);
}
export function facadeWeather(meta,images){
 const recipe=meta?.weather;
 if(!recipe)return null;
 const image=images[recipe.file];
 if(!Number.isInteger(recipe.tileSize)||recipe.tileSize<8||recipe.tileSize>64||
    recipe.rows!==4||!image||image.width!==recipe.tileSize*3||image.height!==recipe.tileSize*recipe.rows||
    recipe.order?.join(',')!=='masonry,glass,metal')throw Error('R277 立面风化材质格式不一致');
 return {image,tileSize:recipe.tileSize};
}
