// New field kit at the original west-stand stone edge in R277. Its materials
// come from O474 (old stand cases) and O546/992/993 (aid boxes); it is not
// an old cabinet moved, a replacement sprite, or the public #355 aid point.
// The exact north art, collision grid and all underlying objects stay native.
export const TILED_STAND_AID_ART=Object.freeze({
  footPx:Object.freeze([456.1,2704.0]),approachPx:Object.freeze([438,2704]),
  boxPx:Object.freeze([449.10,2694.30,463.20,2713.80]),
  nativeBlockedTile:Object.freeze([14,84]),
  sourceObjectIds:Object.freeze([474,546,992,993]),
});
const parts=[];
const palette=Object.freeze({
  contact:[58,68,61],foot:[45,61,60],base:[55,78,76],frame:[69,91,85],
  case:[85,107,102],reed:[96,119,115],tarnish:[96,92,76],rib:[140,152,134],
  warmer:[150,127,99],tape:[160,154,124],canvas:[174,169,134],shade:[45,73,67],
  chalk:[194,190,156],stamp:[77,113,102],metal:[128,135,108],
  moss:[95,114,96],
});
const p=(id,x0,z0,x1,z1,y0,y1,tone,role='stand-aid-kit',response='metal')=>{
  if(!(x1>x0&&z1>z0&&y1>y0))throw Error('Invalid R277 west-stand kit '+id);
  const [a,b,c,d]=TILED_STAND_AID_ART.boxPx;
  if(x0<a||x1>c||z0<b||z1>d||y0<3.033||y1>5.01)throw Error('R277 west-stand kit outside blocked pocket');
  parts.push(Object.freeze({id:'west-stand.aid-kit.'+id,boxPx:Object.freeze([x0,z0,x1,z1]),y:Object.freeze([y0,y1]),
    color:Object.freeze([...palette[tone]]),role,response}));
};
// The crate sits on two skids embedded against the inner curb. This is a
// shallow receiver contact strip in the existing stone, not a new wall.
p('foot-shadow',449.75,2695.15,462.76,2713.55,3.033,3.061,'contact','stand-aid-contact','stone');
p('west-skid',450.28,2695.61,452.22,2712.70,3.056,3.306,'foot','stand-aid-foot');
p('east-skid',460.10,2695.34,462.18,2712.70,3.055,3.305,'foot','stand-aid-foot');
p('deck',449.96,2695.18,462.55,2713.13,3.301,3.484,'base','stand-aid-closed-frame');
p('steel-body',450.16,2695.48,462.30,2712.84,3.478,4.579,'case','stand-aid-case');
p('rolled-base',449.89,2695.14,462.55,2713.15,3.547,3.710,'frame','stand-aid-closed-frame');
p('shadow-lip',449.52,2694.75,462.91,2713.48,4.398,4.610,'base','stand-aid-closed-frame');
p('zinc-lid',449.10,2694.30,463.20,2713.80,4.602,4.796,'reed','stand-aid-closed-lid');
p('inset-lid',449.65,2694.87,462.58,2713.2,4.792,4.865,'case','stand-aid-closed-lid');
p('unpainted-rim-w',449.35,2694.60,450.01,2713.48,4.795,4.827,'rib','stand-aid-rim');
p('unpainted-rim-n',450.29,2694.61,462.80,2695.10,4.794,4.819,'rib','stand-aid-rim');
p('warm-old-patch',458.92,2707.50,462.09,2712.19,4.861,4.904,'tarnish','stand-aid-repaired-lid');
p('warm-old-sheet',459.33,2708.01,461.84,2711.86,4.903,4.931,'warmer','stand-aid-repaired-lid');
p('old-patch-turn',461.49,2709.8,462.12,2711.66,4.928,4.943,'metal','stand-aid-repaired-lid');
// Narrow canvas strap follows the surface all the way down both long faces.
// The cream square and field stitch are readable from each yaw, no emissive.
p('lid-wrapped-strap',450.14,2700.11,462.13,2705.4,4.862,4.928,'tape','stand-aid-canvas','linen');
p('lid-wrap-w',449.91,2700.22,450.19,2705.25,4.215,4.865,'tape','stand-aid-canvas','linen');
p('lid-wrap-e',462.12,2700.22,462.41,2705.25,4.210,4.861,'tape','stand-aid-canvas','linen');
p('top-cloth-tag',452.30,2699.42,459.88,2706.63,4.928,4.953,'canvas','stand-aid-canvas','linen');
// Short paired stitches make a distinct patch at a distance, while avoiding
// a free-floating marker or lit game button on this physical prop.
p('top-tag-stitch-long',455.25,2700.43,456.83,2705.7,4.953,4.984,'stamp','stand-aid-stitch','linen');
p('top-tag-stitch-cross',453.53,2702.17,458.61,2703.82,4.954,4.981,'stamp','stand-aid-stitch','linen');
p('old-case-seal-w',449.95,2701.15,450.01,2704.15,4.327,4.588,'chalk','stand-aid-seal','linen');
p('old-case-seal-e',462.34,2701.15,462.43,2704.15,4.329,4.587,'chalk','stand-aid-seal','linen');
for(const [i,z] of [[0,2696.84],[1,2710.30]]){
  p('west-latch-'+i,449.91,z,450.185,z+1.42,4.306,4.602,'shade','stand-aid-closed-fastener');
  p('west-latch-surface-'+i,449.84,z+.17,449.95,z+1.25,4.401,4.581,'metal','stand-aid-closed-fastener');
  p('east-hinge-'+i,462.22,z,462.68,z+1.45,4.403,4.651,'frame','stand-aid-closed-fastener');
}
p('old-inset-n',451.25,2695.35,461.36,2695.54,3.981,4.387,'base','stand-aid-stamped-panel');
p('old-inset-s',451.27,2712.78,461.35,2712.97,3.981,4.387,'base','stand-aid-stamped-panel');
p('old-corner-oxide',461.38,2712.85,461.70,2713.04,3.767,4.348,'moss','stand-aid-stamped-panel');
export const TILED_STAND_AID_PARTS=Object.freeze(parts);
