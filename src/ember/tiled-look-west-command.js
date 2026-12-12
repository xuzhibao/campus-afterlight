// R277 • 西侧指挥所. The opaque foot of each orthogonal card includes
// its painted cast shadow. Only the original BLOCK cells carry hard feet.
// The #255 observation anchor on the lane and the #351 start stay unchanged.
import {structureKit,mat,chamfer} from './tiled-structure-kit.js';
export const WEST_DUTY_FLOOR='art/look/west-duty-floor.png';
const survey={
 261:[14498,254,2898],269:[14505,329.5,2938],270:[14499,269.5,2938],
 250:[14491,283.5,2838],253:[14500,293,2847],255:[14492,374.5,2858],
 257:[14490,329.5,2873],264:[14496,357,2907],265:[14493,299.5,2918],268:[14494,384.5,2933],
};
export function westCommandProp(p){
 const rec=survey[p.id];
 return !!rec&&p.role==='prop'&&p.sourceLayerId===4&&p.source?.file==='art/source/aftermath.png'
   &&p.source.gid===rec[0]&&p.footPx[0]===rec[1]&&p.footPx[1]===rec[2];
}
// Half-texel cuts from the real north sheet, including the R61 printed
// glass, the terminal's original CP enamel plate, and the R137 oxidised lid.
const chips={
 canvas:[238,2869],hemp:[227,2885],tentTape:[246,2867],patch:[250,2870,262,2880],
 sack:[307,2920],fold:[335,2926],hessian:[302,2924],oxide:[248,2915],redTin:[248,2912],
 iron:[307,2855],rim:[307,2831],plate:[303,2853],enamel:[317,2836],
 chalk:[329,2833],navy:[329,2853],dark:[331,2856],gold:[304,2862],
 rain:[305,2849],trim:[347,2850],turquoise:[314,2855],ivory:[333,2857],
 wood:[282,2894],slat:[284,2890],grain:[302,2887],cord:[286,2888],
 ochre:[360,2919],olive:[261,2818],lid:[270,2805],rust:[295,2814],
 bark:[306,2868],ash:[362,2909],steel:[358,2919],moss:[276,2794],
 roof:[259,2801,278,2813],print:[316,2835,327,2841],cp:[331,2856,342,2862]
};
const rect=Object.fromEntries(Object.entries(chips).map(([key,[x,z,r=x,b=z]])=>[key,[x+.5,z+.5,r+.5,b+.5]]));
export function makeWestCommand(world,art,sprites){
 const lifted=new Set(sprites.filter(westCommandProp));
 if(!lifted.size)return null;
 const ids=new Set([...lifted].map(s=>s.id));
 const stats={members:0},feet=[];
 const {box,slab,bar,face,groups}=structureKit(world,art,rect,2816,3840,stats);
 const {metal,glass,stone,wood}=mat;
 const iron=(x,z,r,s,lo,hi,tone,top=tone)=>box(x,z,r,s,lo,hi,tone,metal,top);
 const pad=(x,z,r,s,h,shade='steel',cap='ash')=>{
   feet.push([x,z,r,s]);slab(chamfer(x,z,r,s,.35),.04,h,shade,stone,cap,false);
 };
 if(ids.has(257)){
   // No billboard: the window, plate, panel and dish are four separate
   // objects. The zinc drip edge turns all four corners of the kiosk.
   pad(321,2849,349,2873,.21);
   slab(chamfer(321.7,2849.7,348.3,2872.3,1.3),.21,2.29,'plate',metal,'rain');
   for(const x of [321.5,347.1])for(const z of [2850.5,2870.1])iron(x,z,x+1.4,z+1.4,.2,2.31,'trim');
   for(const z of [2849.45,2872.1]){
     iron(323,z,346.8,z+.44,.3,.45,'navy');
     iron(322.8,z,346.7,z+.46,2.05,2.24,'trim');
   }
   for(const x of [321.3,348]){
     iron(x,2853,x+.7,2869,1.15,1.99,'iron');
     for(let i=0;i<4;i++)box(x-.04,2853.4+4*i,x+.74,2856.6+4*i,1.22,1.89,'enamel',glass);
     iron(x-.4,2852.6,x+1.1,2869.4,1.04,1.15,'rain','rim');
   }
   iron(324,2872,335,2872.65,.97,1.95,'iron');
   box(324.5,2872.65,334.5,2872.7,1.1,1.8,'dark',glass);
   box(325,2872.7,333.4,2872.8,1.67,1.75,'turquoise',glass);
   iron(323,2872.4,335.3,2872.8,.49,.68,'gold');
   iron(336.7,2872,346,2872.85,.23,2.12,'navy');
   iron(337.2,2872.85,345.5,2873,.88,1.91,'iron');
   face([[337.5,2873.02,1.86],[337.5,2873.02,.93],[345.2,2873.02,.93],[345.2,2873.02,1.86]],'cp',metal);
   iron(337.8,2873,338.5,2873.35,.64,.78,'gold');
   for(let i=0;i<6;i++)iron(325,2849,334,2849.8,.76+i*.178,.85+i*.178,'navy','rim');
   iron(337,2849.15,344,2849.8,.59,1.84,'trim');
   for(const h of [.81,1.4])iron(337.7,2848.95,343.3,2849.22,h,h+.17,'rain');
   slab(chamfer(320.6,2848.7,349.4,2873.4,1.35),2.25,2.4,'iron',metal,'rim');
   slab(chamfer(320.9,2849,349.1,2873.1,1.28),2.4,2.49,'rain',metal,'rim');
   for(const x of [323,328,333,338,343,347])iron(x,2850,x+.24,2872,2.49,2.53,'rain','chalk');
   for(const z of [2851,2863])iron(323,z,336,z+1,2.49,z===2851?2.97:2.63,'navy');
   const slope=z=>2.59+(2865-z)*.03;
   slab(chamfer(322.5,2850.5,336.6,2865,.65),(x,z)=>slope(z)-.08,(x,z)=>slope(z)+.04,'iron',metal,'rain');
   const corners=[[323.1,2851.3],[323.1,2864.3],[336,2864.3],[336,2851.3]];
   face(corners.map(([x,z])=>[x,z,slope(z)+.05]),'print',glass);
   for(const z of [2856,2860])iron(323,z,336,z+.13,slope(z)+.05,slope(z)+.073,'rain');
   iron(341,2855,343,2857,2.48,2.86,'navy');
   // The ceramic receiver is a real concave, double-sided spun shell.
   const dish=(i,r,h)=>{const a=-Math.PI*i/6;return [342+r*Math.cos(a),2856+r*Math.sin(a),2.84+h-r*.064*Math.sin(a)];};
   for(let i=0;i<12;i++){
     face([dish(i,0,0),dish(i,4.9,.32),dish(i+1,4.9,.32)],'chalk',metal);
     face([dish(i,0,-.1),dish(i+1,4.9,.22),dish(i,4.9,.22)],'rain',metal);
     face([dish(i,4.9,.22),dish(i+1,4.9,.22),dish(i+1,4.9,.32),dish(i,4.9,.32)],'navy',metal);
   }
   bar([342,2856,2.84],[342,2858,3.63],.06,.06,'iron');
   iron(341.5,2857.5,342.5,2858.45,3.57,3.75,'navy','chalk');
 }
 if(ids.has(250)){
   pad(258,2817,285.6,2839,.22);
   iron(259,2818,285,2838,.22,.49,'iron');
   iron(259.5,2818.5,284.5,2837.5,.49,2.02,'olive');
   for(const z of [2818,2837.35]){
     iron(260.7,z,275.7,z+.65,.7,1.85,'iron');
     for(let i=0;i<7;i++)iron(261.4+i*2,z-.15,262.25+i*2,z+.8,.7,1.85,'olive','lid');
   }
   iron(277,2837.4,283,2838,.75,1.86,'iron');
   iron(278.1,2838,281.9,2838.1,1.52,1.61,'turquoise');
   for(const x of [259,284.2])for(let i=0;i<5;i++)iron(x,2821,x+.9,2835,.67+i*.23,.81+i*.23,'moss','olive');
   slab(chamfer(258.6,2817.5,285.4,2838.6,.8),2,2.15,'iron',metal,'lid');
   box(259.45,2818.3,284.55,2837.9,2.15,2.18,'rust',metal,'roof');
   for(const x of [260,268,276,283.5])iron(x,2818,x+.36,2838,2.15,2.21,'rust','cord');
   iron(275,2820,281,2826,2.18,2.34,'iron','steel');
   iron(276,2821,280,2825,2.34,3.12,'navy','iron');
   bar([278,2823,3],[280,2822,3.57],.5,.5,'trim');
   iron(278.6,2820.3,281.7,2823.5,3.48,3.64,'iron','rain');
 }
 if(ids.has(253)){
   // The broken trunk is rooted against the generator's eastern kerb;
   // only the fork reaches out above the lane.
   const limbs=[
     [[285,2845,0],[284,2844,1.24],.35],[[284,2844,1.15],[287,2841,2.38],.27],
     [[287,2841,2.33],[285,2842,3.45],.18],[[285,2842,3.43],[286,2843,3.82],.09],
     [[285,2842,3.03],[282,2842,3.25],.095],[[285,2843,1.6],[280,2847,2.26],.15],
     [[280,2847,2.26],[279,2848,2.88],.11],[[280,2847,2.26],[277,2847,2.48],.09],
     [[287,2841,2.3],[291,2844,2.81],.15],[[291,2844,2.81],[292,2843,3.47],.105],
     [[291,2844,2.81],[294,2844,3.1],.08],[[285,2845,.29],[282,2846,.12],.18],
   ];
   feet.push([282,2843,286,2847]);
   for(const [a,b,w] of limbs)bar(a,b,w,w*.86,w<.14?'grain':'bark',wood);
 }
 if(ids.has(255)){
   pad(362,2828,381.5,2847,.22);
   iron(364,2830,380,2846,.22,.46,'iron');
   iron(364.5,2830.5,379.5,2845.6,.46,1.34,'navy','rain');
   for(const x of [365.5,372.3]){
     iron(x,2845.5,x+6.1,2846,.5,1.28,'plate','rim');
     iron(x+.7,2846,x+2.5,2846.3,.91,1.02,'ivory');
     for(let n=0;n<3;n++)iron(x+3,2846,x+5.5,2846.22,.64+n*.165,.72+n*.165,'navy');
   }
   // Brass inspection slip on the service side, facing the original E approach.
   iron(379.5,2839.7,381.4,2846.8,.48,1.28,'iron','rain');
   iron(381.4,2841.9,381.6,2846.3,.73,1.17,'cord');
   for(const z of [2842.6,2843.5,2844.4])iron(381.6,z,381.64,z+.4,.8,1.11,'grain');
   const corner=(i,h)=>{const d=4-(h-1.34)*.89;return [372+(i<2?-d:d),2836+(i%3?d:-d),h];};
   for(let i=0;i<4;i++){
     bar(corner(i,1.34),corner(i,4.52),.141,.141,'trim');
     for(const [j,h] of [1.46,2.49,3.52].entries()){
       const k=(i+1)%4;
       bar(corner(i,h),corner(k,h),.091,.09,'rim');
       bar(corner(j%2?i:k,h),corner(j%2?k:i,h+1),.09,.075,'steel');
     }
   }
   iron(365,2835.6,379,2836.5,4.43,4.61,'navy','rim');
   iron(371,2835,373,2837,4.58,4.98,'trim');
   iron(370.8,2834.8,373.2,2837.2,4.87,5.19,'ochre','gold');
   for(const x of [365.2,368,375.4,378.2])iron(x,2834.1,x+.53,2837.8,4.61,4.7,'chalk');
 }
 if(ids.has(265)){
   for(const [x,z,h,tone] of [[289,2885,1.13,'wood'],[303.3,2893,1.29,'slat'],[289.75,2885.35,2.26,'wood']]){
     const low=h>2?1.13:0,r=x+13,s=z+10;
     if(!low)feet.push([x,z,r,s]);
     for(const a of [x+.55,r-2.15])box(a,z+.1,a+1.6,s-.1,low+.045,low+.17,'grain',wood);
     box(x,z,r,s,low+.16,h-.15,'grain',wood);
     for(let j=0;j<4;j++){
       box(x-.03,z+j*2.5+.12,r+.03,z+j*2.5+2.47,h-.16,h-.037,j===1?'rust':tone,wood);
       for(const side of [z-.12,s-.02])box(x+.1,side,r-.1,side+.14,low+.205+j*(h-low-.38)/4,low+.18+(j+1)*(h-low-.38)/4,'slat',wood);
     }
     for(const a of [x+1.8,r-2.45]){
       iron(a,z-.21,a+.65,s+.22,h-.055,h,'cord');
       for(const side of [z-.21,s+.12])iron(a,side,a+.65,side+.11,low+.16,h,'cord');
     }
     for(const a of [x-.05,r-.3])bar([a,z+.62,low+.24],[a,s-.62,h-.19],.109,.118,'wood',wood);
     box(x+4.2,s+.1,x+8.8,s+.18,h-.45,h-.32,'ivory',wood);
   }
 }
 if(ids.has(261)){
   // Canvas ridge, open mouth, wrapped hems and the old R137 repair.
   feet.push([225,2881,247,2909]);
   box(225,2881,247,2909,.04,.14,'grain',wood);
   for(const side of [-1,1]){
     const edge=236+side*10.7;
     const roof=[[236,2881,2.43],[236,2909,2.43],[edge,2909,.29],[edge,2881,.29]];
     if(side<0)roof.reverse();
     face(roof,'canvas',7);face([...roof].reverse(),'moss',7);
     const hem=[[edge,2881,.12],[edge,2909,.12],[edge,2909,.29],[edge,2881,.29]];
     face(side<0?hem:hem.reverse(),'moss',7);
     const flap=[[236,2909,2.43],[236+3*side,2909,.17],[edge,2909,.17]];
     face(side<0?flap.reverse():flap,'hemp',7);
     for(const z of [2881,2887,2899,2909])bar([236,z,2.43],[edge,z,.29],.075,.073,'tentTape',7);
   }
   face([[225.3,2881,.15],[236,2881,2.43],[246.7,2881,.15]],'hemp',7);
   face([[238,2889,2.05],[238,2897,2.05],[242,2897,1.25],[242,2889,1.25]],'patch',7);
   bar([236,2881,2.43],[236,2909,2.43],.12,.13,'hemp',7);
   for(const z of [2881,2909])bar([236,z,.12],[236,z,2.55],.094,.09,'wood',wood);
 }
 if(ids.has(270)){
   // The drums sit on the edge of the tent platform, off the supply lane.
   for(const [x,z,h] of [[250.4,2902,.97],[252.4,2907.3,1.05],[252.2,2897.3,.93]]){
     feet.push([x-2.1,z-2.1,x+2.1,z+2.1]);
     const hoop=r=>Array.from({length:12},(_,i)=>[x+r*Math.cos(i*Math.PI/6),z-r*Math.sin(i*Math.PI/6)]);
     slab(hoop(2),.045,h,'oxide',metal,'redTin',false);
     for(const y of [.09,.35,h-.33,h-.04])slab(hoop(2.1),y,y+.044,'navy',metal,'redTin');
     iron(x+.7,z-.3,x+1.32,z+.3,h+.004,h+.06,'iron','gold');
   }
 }
 if(ids.has(269)){
   // Stagger the seven filled sacks on the shelter side of the barrier.
   feet.push([352.2,2933,381.8,2938]);
   for(let i=0;i<7;i++){
     const x=352.3+7.38*(i%4)+(i<4?0:3.63),z=2933+(i%3)*.39,h=i<4?.048:.365;
     slab(chamfer(x,z,x+7.21,z+4,.82),h,h+.277,'sack',7,'fold',false);
     slab(chamfer(x+.22,z+.19,x+7,z+3.82,.83),h+.275,h+.345,'fold',7,i%2?'hemp':'hessian');
     box(x+.57,z+1.7,x+6.83,z+1.97,h+.345,h+.36,'fold',7);
   }
 }
 if(ids.has(268)){
   // An anchored jersey barrier, with hazard paint facing both approaches.
   pad(354,2926,383,2932,.27);
   iron(354.4,2927,382.6,2931,.27,1.03,'steel','ash');
   for(const z of [2926.94,2931.06])for(const x of [356,362,368,374]){
     const p=[[x,z,.36],[x+3,z,.36],[x+5.1,z,.94],[x+2.1,z,.94]];
     face(z<2930?p.reverse():p,'ochre',metal);
   }
   iron(356,2928,356.9,2929,1.03,1.5,'iron');
   iron(354.9,2927.7,358,2929.3,1.5,1.74,'ochre','chalk');
 }
 if(ids.has(264)){
   pad(362.2,2913,365.8,2917,.2);
   iron(363.5,2914.5,364.5,2915.5,.2,3.35,'trim');
   bar([364,2915,2.73],[360.5,2911,3.34],.09,.09,'rain');
   bar([364,2915,3.4],[357,2907,3.4],.14,.15,'navy');
   iron(354.4,2905.8,359.6,2908.2,3.26,3.54,'iron','rim');
   iron(354.9,2906.2,359.1,2907.8,3.12,3.27,'ochre');
 }
 return {lifted,feet,stats,groups:groups(k=>'r277-west-command-'+k)};
}
