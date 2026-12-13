import {EAST_DISTRIBUTION} from './tiled-grid-service.js';

export const EAST_LEGS=Object.freeze({
 cabinet:EAST_DISTRIBUTION.name,
 lamp:'检修步道 · 验灯',
 desk:'周衡工坊 · 交纸单',
});

// Only the survivor's current walk can take over the order rail. Its tag
// lives on that queue entry and expires with it, never in the campaign save.
export function eastMarch({current:job,paused},path,grid,east,measure){
 if(job?.kind!=='move'||!job.eastLeg||job.open||!path.length)return null;
 const [x,z]=path.at(-1),leg=job.eastLeg;
 if(x!==job.x||z!==job.z)return null;
 // As soon as the actual E action is in reach, defer to the local slip.
 const active=leg==='cabinet'?grid.phase==='unpowered':
  leg==='lamp'?east?.stage==='fed'&&east.here!=='lamp':
  leg==='desk'&&east?.stage==='sighted'&&east.here!=='desk';
 if(!active)return null;
 return {leg,title:EAST_LEGS[leg],status:paused?'已暂停':'行进中',
  detail:'沿路余 '+Math.round(measure(path))+' 米'};
}
