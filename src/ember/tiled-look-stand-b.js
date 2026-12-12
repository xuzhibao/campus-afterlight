// West athletics B section. Coordinates follow native R09 paint centers (x/z
// in Tiled pixels), heights are metres above the outdoor ground. The support
// aisle, actual aid tin, equipment cases, and the A section are separate.
import {STAND_B_SOURCE} from './tiled-stand-b-registration.js';
export const STAND_B_ID='r277-visual-west-grandstand-south-1';
export const STAND_CASE_SOURCE=474;
export const isWestStandCase=s=>s.id===STAND_CASE_SOURCE&&s.sourceLayerId===23&&s.source?.gid===14959;
export const STAND_B_ART='art/look/r277-west-stand-b.png';
import {makeStand, standFeet} from './tiled-stand-structure.js';
const bays=[[0,2597.5,2706],[1.9,2709.8,2723.2],[6,2727.2,2837]];
const sheds=[[453,2542.5,485,2624],[452,2760.5,484,2815]];
const section={
 source:STAND_B_SOURCE,letter:'b',art:STAND_B_ART,bays,sheds,origin:567.9,
 secondFinish:'wood',finishKind:5,steps:[[.7,2706.3],[3.3,2723.4]],
 mounts:[[574,2712],[584,2713.5],[594,2715.5],[604,2717.5]],
 repairs:new Map([['466:0:0','patchwood'],['466:1:1','patchpaint'],['466:0:3','patchwood2']]),
 curb:{x:620,z:2632,count:16},
};
export const westStandFeet=()=>standFeet(section);
export const makeWestStandB=world=>makeStand(world,section);
