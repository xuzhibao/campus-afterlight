// R277 / R208 #456, object 1179, GID 15611. Low, closed northwest dining service wing.
// Visual mesh details only. The original body, footing and canopy envelope remain closed;
// no doorway, entrance, hit/occupancy tile, inventory object, indicator or new route.
export const TILED_ANNEX_ZINC_REPLACES=Object.freeze([
  'dining-01.old-annex-step-cap',
  'dining-01.old-annex-fold.3349',
  'dining-01.old-annex-fold.3382',
  'dining-01.old-annex-fold.3405',
]);
const part=[];
const c=Object.freeze({
  trim:[67,79,72], folded:[103,114,101], shell:[82,94,82], mid:[91,104,92],
  pale:[106,117,107], zinc:[87,104,99], repaired:[132,126,97],
  foldedLight:[121,134,127], oldDuct:[110,124,120], docket:[123,136,131],
  seamShade:[61,75,72], pipeShadow:[75,92,88], wallTint:[111,119,108],
  coolRepair:[126,135,120], chalk:[127,132,115], mortar:[85,95,85],
  darkFoot:[79,99,83],
});
const put=(key,x0,z0,x1,z1,low,high,pal,kind,role)=>{
 if(!(x1>x0&&z1>z0&&high>low))throw Error('Invalid R277 annex weather part '+key);
 part.push(Object.freeze({id:'dining-01.annex-zinc.'+key,boxPx:Object.freeze([x0,z0,x1,z1]),y:Object.freeze([low,high]),
   color:Object.freeze([...c[pal]]),response:kind,role}));
};
const tin=(key,x0,z0,x1,z1,a,b,pal,role='rear-shelter-eave')=>put(key,x0,z0,x1,z1,a,b,pal,'metal',role);
const stone=(key,x0,z0,x1,z1,a,b,pal,role='rear-patched-infill')=>put(key,x0,z0,x1,z1,a,b,pal,'stone',role);

// Original footprint and original eave remain. Replace one uniform oversized stepped cap
// with three independently folded sheets. All their seams now rise above the skin,
// unlike the old 7.90..8.00 folds hidden by the 8.16 cap.
tin('cap-backing',360,3337,408,3423,7.84,8.04,'trim');
tin('cap-west-old-zinc',360.12,3337.16,374.0,3422.84,8.025,8.09,'shell');
tin('cap-middle-relaid-zinc',374.45,3337.16,390.3,3422.84,8.025,8.13,'mid');
tin('cap-east-gray-zinc',390.88,3337.16,407.88,3422.84,8.025,8.16,'zinc');
tin('fold-west-raised',373.86,3338.32,374.58,3421.6,8.04,8.257,'folded');
tin('fold-east-raised',390.18,3338.32,391.03,3421.6,8.09,8.313,'foldedLight');
tin('fold-eave-weak-ridge',404.3,3341.6,404.87,3420.1,8.14,8.25,'folded');
tin('old-end-cap-north',360.22,3337.35,406.72,3338.47,8.075,8.188,'folded');
tin('old-end-cap-south',360.22,3421.3,406.72,3422.32,8.075,8.198,'folded');
tin('pale-rectangular-replacement',376.25,3390.6,388.66,3411.8,8.103,8.272,'repaired','rear-closed-louver');
tin('replacement-compressed-edge',376.48,3411.56,388.41,3412.08,8.13,8.250,'trim');
for(const [n,x,z] of [[1,376.78,3391.68],[2,387.71,3391.62],[3,376.82,3410.62],[4,387.68,3410.71]]){
  tin('flush-old-rivet-'+n,x,z,x+.44,z+.44,8.253,8.326,'mortar');
}

// The small U-shaped roof casing in the exact north reference is low and dead-ended.
// Three boxes meet at the bends with separate heights. This is an exterior casing,
// not a roof hatch or a climbable ledge.
tin('casing-bed-west',363.2,3344,372.4,3388.8,8.08,8.245,'pipeShadow');
tin('casing-bed-north',372.4,3344,390.5,3352.16,8.095,8.240,'pipeShadow');
tin('casing-bed-south',372.4,3380.45,390.5,3388.8,8.095,8.238,'pipeShadow');
tin('casing-long-fold',364.65,3345.16,370.95,3387.41,8.191,8.766,'oldDuct');
tin('casing-north-return',370.95,3345.16,389.2,3351.0,8.183,8.805,'docket');
tin('casing-south-return',370.95,3381.57,389.2,3387.41,8.182,8.765,'oldDuct');
tin('casing-north-sealed-end',388.19,3345.25,389.28,3350.94,8.242,8.838,'seamShade');
tin('casing-south-sealed-end',388.26,3381.65,389.28,3387.34,8.241,8.793,'seamShade');
tin('casing-west-aged-clamp',364.51,3361.65,371.08,3366.79,8.38,8.829,'repaired','rear-closed-louver');
tin('casing-south-fold-joint',378.49,3381.47,379.22,3387.51,8.40,8.802,'foldedLight');
tin('casing-north-fold-joint',378.56,3345.06,379.25,3351.1,8.43,8.837,'foldedLight');

// Follow the old thin molded west lip instead of protruding as a newly added pipe.
tin('west-gutter-dark-edge',353.13,3332.0,354.37,3420.94,7.52,7.815,'seamShade','recessed-drip-lip');
tin('west-gutter-fold',353.43,3332.5,354.48,3420.65,7.85,8.016,'folded','recessed-drip-lip');
tin('west-gutter-short-patch',353.27,3406.7,354.57,3417.12,7.71,7.956,'zinc','recessed-drip-lip');
tin('south-return-lip',354.13,3420.92,399.95,3422.23,7.61,7.735,'seamShade','recessed-drip-lip');
tin('north-return-lip',354.13,3332.04,396.52,3333.11,7.58,7.724,'folded','recessed-drip-lip');

// Small tied-in masonry repairs, in shallow uneven strips rather than door-shaped rectangles.
stone('west-wall-lower-edge',355.67,3359.4,356.18,3399.6,3.37,3.68,'darkFoot','rear-pipe-foot-stone');
stone('west-patched-lower-course',355.69,3357.51,356.21,3376.45,4.05,4.34,'wallTint');
stone('west-patched-mid-course',355.68,3364.40,356.19,3380.75,4.34,4.61,'coolRepair');
stone('west-patched-upper-short',355.72,3372.01,356.23,3379.26,4.61,4.82,'chalk');
stone('west-runoff-under-old-lip',355.81,3406.8,356.06,3411.33,5.13,6.68,'mortar','rear-sill-drip-stone');
stone('north-patched-course',365.2,3333.72,380.18,3334.15,4.97,5.27,'coolRepair');
stone('north-patched-short-course',372.65,3333.76,384.4,3334.19,4.75,4.97,'wallTint');
stone('north-foot-mineral',366.9,3333.81,385.3,3334.17,3.25,3.53,'darkFoot','rear-pipe-foot-stone');
stone('south-patched-flat-lower',378.1,3421.94,395.6,3422.45,3.92,4.19,'wallTint');
stone('south-patched-flat-middle',370.24,3421.96,387.16,3422.42,4.19,4.48,'coolRepair');
stone('south-wall-damp-foot',373.62,3421.97,401.14,3422.49,3.20,3.51,'mortar','rear-pipe-foot-stone');

if(new Set(part.map(p=>p.id)).size!==part.length)throw Error('Duplicate R277 annex detail id');
export const TILED_ANNEX_ZINC_PARTS=Object.freeze(part);
