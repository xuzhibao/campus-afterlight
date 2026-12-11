// Prompts on the outdoor footplate describe existing, reachable field orders.
// These never create a target, reveal a remote site, or bind a key.
const patrolStamp='<svg aria-hidden="true" viewBox="0 0 14 12" width="14" height="12" shape-rendering="crispEdges"><path fill="currentColor" d="M0 2h4V1h2v1h3V1h4v9h-3v1H8v-1H5v1H1V9H0zm2 1v6h2V3zm4 0v6h2V3zm4 0v5h2V3z"/></svg>';
export function patrolAction(grid,relay,aid,door){
 if(grid?.near)return grid.phase==='near'?'接通馈线':'';
 if(relay?.near)return relay.phase==='near'?'抄巡检条':'';
 if(aid?.near)return aid.phase==='near'?'领急救包':'';
 return door?'推门':'';
}
export function patrolStrip(escapedPlace,action=''){
 const here=action?'<span class="patrol-order"><kbd>E</kbd> '+action+'</span>':'';
 return '<strong class="patrol-place">'+escapedPlace+'</strong><small class="patrol-reading">'+patrolStamp+'<span><kbd>M</kbd> 战术图</span>'+here+'</small>';
}
