// R277 eastern emergency station. #352 is the tactical point, not 校核灯塔.
// Exterior game dressing only: the north source, native out-of-play scenery,
// interaction route, physics, visibility rules and save schema are separate.
export const TILED_DISTRIBUTION_REPLACES_SPRITES=Object.freeze([61]);
export const TILED_DISTRIBUTION_POWER=Object.freeze({
  source:Object.freeze({objectId:352,name:'东区应急电站',footPx:Object.freeze([2032,944]),tile:Object.freeze([63,29])}),
  switchPx:Object.freeze([2032,916]),
  cabinetPx:Object.freeze([2028,880]),
  routeBoundsPx:Object.freeze([2264,945,2297,984]),
  receiver:Object.freeze({name:'东站检修步道',sourceLampObjectId:627,sourcePowerPreviewObjectId:628,footPx:Object.freeze([2303,988]),pavingBoundsPx:Object.freeze([2289,992,2324,1019])}),
});
const stat=[], on=[];
const pal={
  sole:[51,62,58], brace:[76,83,72], green:[85,91,79], muted:[105,111,99],
  dark:[55,66,63], ochre:[171,144,102], old:[143,122,91], warm:[185,157,108],
  mark:[112,94,61], lightFrame:[64,78,72], cold:[82,106,102],
  amber:[241,202,126], filament:[235,170,69], highlight:[251,221,149],
};
const add=(list,k,x0,z0,x1,z1,b,t,c,role,material='metal')=>{
  if(!(x1>x0&&z1>z0&&t>b))throw Error('Invalid R277 east power visual '+k);
  list.push(Object.freeze({id:'east-station.02.'+k,boxPx:Object.freeze([x0,z0,x1,z1]),y:Object.freeze([b,t]),
    color:Object.freeze([...pal[c]]),role,response:material}));
};
// R14 station foreground and R182 original generator shell: two raised skids,
// cool-green housing, aged ochre case cap and the old lightning device mark.
add(stat,'skid-west',2018,870,2023,895,3.05,3.50,'sole','generator-skid');
add(stat,'skid-east',2047,870,2052,895,3.05,3.50,'sole','generator-skid');
add(stat,'base',2017,868,2053,894,3.48,3.94,'brace','generator-base','stone');
add(stat,'body',2019,868,2052,893,3.91,6.05,'green','generator-body');
add(stat,'bottom-belt',2018.7,867.7,2052.3,893.25,4.02,4.26,'dark','generator-case-band');
add(stat,'lid-outer',2018.5,867.4,2052.5,893.5,6.02,6.22,'old','generator-rolled-cap');
add(stat,'lid-body',2020,868.5,2050.5,892.5,6.21,6.34,'ochre','generator-rolled-cap');
add(stat,'lid-repair',2045,871,2050,889,6.34,6.40,'warm','generator-zinc-repair');
add(stat,'closed-bend',2040,869,2046,878,6.34,6.91,'dark','generator-closed-conduit');
add(stat,'closed-bend-cover',2041,868.6,2045,876.5,6.88,7.06,'muted','generator-closed-conduit');
add(stat,'closed-bend-cap',2039.6,869.5,2046.4,874.1,7.04,7.21,'lightFrame','generator-conduit-cap');
for(let i=0;i<6;i++){
  const x=2021+2.6*i;
  add(stat,'closed-slat-s'+i,x,893,x+1.0,893.28,4.46,5.67,'dark','closed-louver');
  add(stat,'closed-slat-n'+i,x,867.7,x+1,868,4.46,5.67,'dark','closed-louver');
}
for(const side of ['w','e']){
  const x=side==='w'?2018.66:2052.0;
  for(let i=0;i<4;i++){const z=873+3.15*i;add(stat,'closed-slat-'+side+i,x,z,x+.34,z+1.2,4.46,5.52,'dark','closed-louver');}
}
// Short ochre mark derived from R182 #1089 opaque outline (recognizable both close and 16px/格).
[[2029,869.8,2034,872.0],[2027,871.9,2032,874.1],[2025,874.0,2031,876.4],
 [2026,876.3,2033,878.3],[2029.7,878.2,2033.1,880.1],[2027,880,2031.2,882.2],
 [2024.2,882.1,2028.7,883.6]].forEach((r,i)=>add(stat,'old-stamp-'+i,...r,6.398,6.428,'mark','old-lightning-print'));
// Four physical, hooded junction status faces. The active profile is mounted
// just outside the dormant glass; the casing is not state-dependent.
const panels=[
  ['s',[2040.1,893,2049.4,893.45],[2041.3,893.43,2048.1,893.62],[2041.5,893.61,2047.9,893.83]],
  ['n',[2040.1,867.54,2049.4,868],[2041.3,867.35,2048.1,867.55],[2041.5,867.13,2047.9,867.36]],
  ['w',[2018.50,884,2019,891.4],[2018.29,885.10,2018.51,890.3],[2018.08,885.25,2018.3,890.1]],
  ['e',[2052,884,2052.50,891.4],[2052.49,885.10,2052.70,890.3],[2052.69,885.25,2052.92,890.1]],
];
for(const [s,frame,off,lens] of panels){
  add(stat,'status-frame-'+s,...frame,4.78,5.87,'lightFrame','breaker-frame');
  add(stat,'status-off-'+s,...off,5.02,5.54,'cold','breaker-dormant','glass');
  add(on,'status-on-'+s,...lens,5.08,5.50,'amber','breaker-live','glass');
}
add(stat,'cap-hatch-frame',2037.5,882,2049.0,888.0,6.348,6.46,'dark','breaker-frame');
add(stat,'cap-hatch-off',2038.9,883.5,2047.6,886.5,6.459,6.51,'cold','breaker-dormant','glass');
add(on,'cap-hatch-on',2039.3,883.75,2047.2,886.25,6.505,6.56,'highlight','breaker-live','glass');
// These are the exact native X/Z texel runs in R25 hidden preview #628,
// reduced only by its original alpha. Glowing material within the existing
// buried outline, intentionally near-flush on an entirely unchanged path.
const r25Runs=[
  [2264,945,2272,947],[2270,947,2272,950],[2271,950,2273,955],
  [2271,955,2274,956],[2272,956,2275,957],[2274,957,2277,958],
  [2275,958,2278,959],[2276,959,2278,965],[2276,965,2279,966],
  [2278,966,2281,967],[2280,967,2283,968],[2282,968,2284,969],
  [2283,969,2286,970],[2285,970,2288,971],[2287,971,2291,972],
  [2289,972,2291,979],[2289,979,2292,980],[2291,980,2294,981],
  [2292,981,2296,982],[2294,982,2297,983],[2295,983,2296,984],
];
r25Runs.forEach((r,i)=>add(on,'authored-cable-'+i,...r,3.050,3.10,'filament','r25-recessed-cable','glass'));
// Marker lamps from original R14 protector. Their pixels are status art, not
// destinations, colliders, or new electrical objects.
[[2088,960,2091,963],[2111,949,2114,952],[2139,938,2142,941],[2183,938,2186,941]].forEach((r,i)=>add(on,'r14-feed-'+i,...r,3.052,3.103,'amber','r14-recessed-feed','glass'));
// The existing R25 #627 fixture itself stays native. These four illuminated
// faces sit over the authored lamp head only, within its edge and below y8.48.
add(stat,'lamp-top-frame',2302,983.4,2311,986.7,7.78,8.18,'lightFrame','path-lamp-frame');
add(stat,'lamp-lens-dark',2302.7,983.32,2310.3,986.80,7.96,8.152,'dark','path-lamp-dormant','glass');
add(on,'lamp-top',2302.9,983.55,2310.1,986.45,8.177,8.34,'highlight','walk-receiver','glass');
add(on,'lamp-south',2303.1,986.7,2310,986.94,7.99,8.147,'amber','walk-receiver','glass');
add(on,'lamp-north',2303.1,983.13,2310,983.36,7.99,8.147,'amber','walk-receiver','glass');
add(on,'lamp-west',2301.82,983.75,2302,986.4,7.99,8.147,'amber','walk-receiver','glass');
add(on,'lamp-east',2311,983.75,2311.18,986.4,7.99,8.147,'amber','walk-receiver','glass');

export const TILED_DISTRIBUTION_PARTS=Object.freeze(stat);
export const TILED_DISTRIBUTION_LIGHTS=Object.freeze(on);
