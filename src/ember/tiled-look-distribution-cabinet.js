// R277 #536 / #537: the native north remains exact. In the angled renderer
// remove the detached billboard faces and dress the old native pad with one
// almost flush 02 zinc inspection cover. No active handle or solid occupancy.
export const TILED_EAST_CABINET_REPLACES_SPRITES=Object.freeze([536,537]);
export const TILED_EAST_CABINET_GROUND=Object.freeze({
 file:'art/look/r277-east-cabinet-ground.png',
 boundsPx:Object.freeze([2143,913,2237,958]),heightWorld:3.031,
 sha256:'9605f16629c11d4c8d285d81458579dbf9c06bd5496da383788ab3128fbf0de3',
 sourceGroundSha256:'cc90832015c2d9b4f1449132f558a7e6e23472ac71e4911922179327eef806c2',
});
const ps=[];
const c={
 seam:[47,60,54],silk:[78,104,102],old:[80,107,104],rim:[101,126,118],
 steel:[62,85,86],dark:[37,63,67],tin:[141,132,111],repair:[162,138,98],
 darkRepair:[148,119,83],stencil:[190,178,135],rail:[84,109,104],
};
function shape(id,x0,z0,x1,z1,y0,y1,col,role='flush-cabinet-cover'){
 if(!(x1>x0&&z1>z0&&y1>y0&&y1<=3.12))throw new Error('Invalid flush station plate');
 ps.push(Object.freeze({id:'east-station.passive-pad.'+id,boxPx:Object.freeze([x0,z0,x1,z1]),
   y:Object.freeze([y0,y1]),color:Object.freeze([...c[col]]),response:'metal',role}));
}
// One closed cover in the old pad's middle well, south of the old embedded
// cable and north of the older stone path; no visible fixture above Y3.12.
shape('case-seam',2147.8,944.2,2234.9,959.5,3.035,3.055,'seam');
shape('rolled-sill',2148.42,944.75,2234.25,958.9,3.054,3.081,'silk');
shape('zinc-cover',2149.25,945.42,2233.5,958.25,3.080,3.104,'old');
shape('upper-hem',2149.65,945.60,2233.1,946.27,3.103,3.113,'rim');
shape('lower-hem',2149.65,957.52,2233.1,958.02,3.103,3.112,'dark');
// Two repair joins belong to this one lid, not new openings or panel handles.
shape('repaired-join-shadow-a',2177.58,946.5,2178.26,957.55,3.103,3.114,'steel');
shape('repaired-join-top-a',2178.25,946.5,2178.58,957.55,3.103,3.115,'rail');
shape('repaired-join-shadow-b',2207.68,946.5,2208.36,957.55,3.103,3.114,'steel');
shape('repaired-join-top-b',2208.35,946.5,2208.69,957.55,3.103,3.115,'rail');
shape('old-copper-repair-oxidized',2212.45,947.04,2228.95,956.73,3.103,3.111,'tin');
shape('old-copper-repair-pale',2213.3,947.66,2228.20,956.0,3.11,3.114,'repair');
shape('old-copper-repair-stain',2223.10,953.64,2228.20,956.0,3.113,3.117,'darkRepair');
[[2151.6,946.82],[2151.6,956.52],[2192.5,946.82],[2192.5,956.52],[2230.65,946.82],[2230.65,956.52]].forEach(([x,z],i)=>{
 shape('flush-rivet-'+i,x,z,x+.67,z+.65,3.103,3.116,'dark');
});
// Restore the original dull R55 '02' art motif as attached ink, not a
// wayfinding control. At default four-axis zoom it reads as a short stencil.
[['111','101','101','101','111'],['111','001','111','100','111']].forEach((digit,d)=>digit.forEach((r,z)=>{
 for(let i=0;i<3;i++){if(r[i]!=='1')continue;
  const x=2155.35+d*8.4+i*2.0,t=947.33+z*1.71;
  shape('old-02-'+d+'-'+z+'-'+i,x,t,x+1.97,t+1.64,3.104,3.119,'stencil','flush-02-inherited-stencil');
 }
}));
export const TILED_EAST_CABINET_PARTS=Object.freeze(ps);
