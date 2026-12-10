// R277 southern dorm 08. Original map #7/O364 defines the southern wall
// plane at z=3477. The art is an aligned four-axis reconstruction of the
// native dark double door in original layer 2 and R222 layer 513 O1236.
// No room definitions, teleport trigger, nav edits, or north-art editing.
export const TILED_DORM_THRESHOLD_ART=Object.freeze({
 buildingId:'dorm-08',sourceFootprintObjectId:364,sourceFootprintLayer:7,
 sourceDetailObjectId:1236,sourceDetailLayer:513,
 wallZ:3477,visualThresholdPx:Object.freeze([1384,3483]),walkPx:Object.freeze([1384,3494]),
 nativeVisualDoorBoundsPx:Object.freeze([1366,3456,1403,3477]),
 boxPx:Object.freeze([1367.7,3476.65,1400.65,3486.8]),
 highSilhouetteY:6.415,
});
const parts=[];
const color=Object.freeze({
 deep:[24,36,45], face:[33,48,57], aged:[42,57,69], grille:[39,54,66], glazing:[32,47,55],
 roof:[48,66,81], sill:[75,90,99], stepDark:[63,75,84], stepMid:[84,99,111],
 stepLight:[111,129,144], granite:[108,126,141], mortar:[54,66,75], oldMetal:[81,75,78],
 rim:[54,75,90], warm:[121,110,88], jamb:[42,53,61],
});
const add=(id,x,z,x1,z1,y,y1,palette,role='dorm08-threshold-face',response='metal')=>{
 const [a,b,c,d]=TILED_DORM_THRESHOLD_ART.boxPx;
 if(!(x1>x&&z1>z&&y1>y)||x<a||x1>c||z<b||z1>d||y<3.028||y1>6.415)throw Error('R277 08 south entry part outside native door canopy '+id);
 parts.push(Object.freeze({id:'dorm-08.authored-entry.'+id,boxPx:Object.freeze([x,z,x1,z1]),
  y:Object.freeze([y,y1]),color:Object.freeze([...color[palette]]),role,response}));
};
// Original stone tread ends at the original BLOCKED fringe. No part overlays
// the exterior WALK landing in row 109; old workshop/safehouse UI is separate.
add('sill-contact',1367.7,3476.65,1400.65,3486.8,3.028,3.064,'stepDark','window-sill','stone');
add('sill-lower',1367.88,3477.04,1400.43,3486.46,3.061,3.150,'stepMid','window-sill','stone');
add('sill-lower-wear',1371.95,3485.90,1397.95,3486.45,3.149,3.171,'granite','door-sill-iron','stone');
add('sill-mid',1369.00,3477.12,1399.65,3483.93,3.14,3.238,'granite','window-sill','stone');
add('sill-top',1370.35,3477.13,1398.27,3481.00,3.235,3.300,'stepLight','window-sill','stone');
add('sill-lip-mid',1371.28,3483.54,1397.39,3483.97,3.218,3.248,'sill','door-sill-iron','stone');
add('sill-grout-east',1398.28,3477.4,1398.7,3483.78,3.237,3.247,'mortar','window-sill','stone');
add('sill-grout-west',1369.75,3477.35,1370.17,3483.78,3.237,3.247,'mortar','window-sill','stone');
// The atlas facade is retained except for a thin dark recess lining on the
// existing door. The head and jambs project beyond the actual door leaves.
add('shadow-pocket',1368.8,3477.025,1399.53,3477.24,3.28,6.14,'deep','dark-inner-jamb');
add('outer-jamb-west',1368.20,3477.116,1370.44,3479.23,3.282,6.092,'jamb','dark-inner-jamb');
add('outer-jamb-east',1397.91,3477.112,1400.2,3479.22,3.282,6.09,'jamb','dark-inner-jamb');
add('rim-jamb-west',1368.45,3479.17,1369.2,3479.54,3.30,6.00,'roof','door-stile');
add('rim-jamb-east',1399.21,3479.16,1399.92,3479.53,3.30,6.01,'roof','door-stile');
add('inner-jamb-west',1370.37,3477.206,1370.94,3478.12,3.312,5.999,'deep','dark-inner-jamb');
add('inner-jamb-east',1397.21,3477.207,1397.96,3478.12,3.312,5.999,'deep','dark-inner-jamb');
// Restrained dark double leaves with a central divider and a small, non-lit
// transom. These articulated artistic planes do not change interaction state.
[[1371.05,1383.38],[1384.60,1397.04]].forEach(([l,r],i)=>{
 add('leaf-'+i,l,3477.18,r,3477.52,3.315,5.788,i===0?'face':'aged','closed-door-leaf');
 add('top-inset-'+i,l+.55,3477.51,r-.55,3477.63,4.42,5.42,'glazing','inset-opaque-glass','glass');
 add('kickboard-'+i,l+.57,3477.516,r-.57,3477.72,3.457,3.709,'grille','door-kickplate');
 add('mid-rail-'+i,l+.35,3477.604,r-.38,3477.75,4.290,4.413,'rim','door-stile');
 add('bottom-rail-'+i,l+.42,3477.657,r-.45,3477.772,3.39,3.46,'rim','door-stile');
 add('inset-stile-'+i,l+.5,3477.6,l+.92,3477.78,3.396,5.775,'grille','door-stile');
 add('latch-'+i,i===0?r-1.05:l+.7,3477.752,i===0?r-.68:l+1.07,3478.0,4.145,4.277,'warm','dull-cast-door-hardware');
});
add('leaf-divider',1383.78,3477.51,1384.27,3477.825,3.301,5.793,'deep','door-stile');
add('transom-base',1370.53,3477.17,1397.83,3477.643,5.785,6.005,'roof','window-lintel');
add('transom-w',1371.27,3477.57,1383.57,3477.721,5.828,5.967,'glazing','inset-opaque-glass','glass');
add('transom-e',1384.53,3477.571,1397.02,3477.723,5.826,5.969,'glazing','inset-opaque-glass','glass');
add('lintel-mortar',1368.09,3477.032,1400.12,3478.55,6.005,6.153,'oldMetal','window-lintel','stone');
add('entry-cap-shadow',1367.82,3477.004,1400.49,3481.38,6.145,6.289,'sill','recessed-drip-lip');
add('entry-cap-roof',1367.75,3477.025,1400.59,3481.47,6.284,6.387,'roof','recessed-drip-lip');
add('entry-cap-rainlip',1367.84,3481.41,1400.55,3481.83,6.263,6.415,'rim','recessed-drip-lip');
export const TILED_DORM_THRESHOLD_PARTS=Object.freeze(parts);
