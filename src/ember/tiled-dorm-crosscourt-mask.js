// Layer 1 hardscape ∩ original layer 5 BLOCK; [top,bottom,left,right,…), native pixels.
export const CROSSCOURT_OCCUPIED_ROWS=Object.freeze([[3230,3232,2304,2336],[3232,3262,2112,2528],[3262,3263,2112,2157,2158,2166,2167,2175,2176,2436,2437,2445,2446,2528],[3414,3446,2112,2528],[3446,3447,2112,2157,2158,2166,2167,2436,2437,2528]].map(Object.freeze));
export function isDormCrosscourtOccupiedPixel(px,py){
 const x=Math.floor(px),y=Math.floor(py);
 for(const [t,b,...ends] of CROSSCOURT_OCCUPIED_ROWS){
  if(y<t)return false;if(y>=b)continue;
  for(let i=0;i<ends.length;i+=2)if(x>=ends[i]&&x<ends[i+1])return true;
  return false;
 }
 return false;
}
