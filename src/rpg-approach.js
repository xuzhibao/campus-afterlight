// Choose a complete path whose final waypoint plus the movement stop tolerance
// lies inside the interaction radius. A partial grid path is not an arrival.
export function approachInteraction(sim,target,range=2.9,{lineOfSight=false}={}){
 const visible=p=>!lineOfSight||sim._lineFree(p,target,.05);
 const p=sim.state.player;if(Math.hypot(p.x-target.x,p.z-target.z)<=range&&visible(p))return true;
 const candidates=[];for(const radius of [1.45,1.65,1.8])for(let i=0;i<16;i++){const a=i*Math.PI/8,q={x:target.x+Math.sin(a)*radius,z:target.z+Math.cos(a)*radius};if(sim._free(q.x,q.z,.9)&&visible(q))candidates.push(q);}
 candidates.sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z));
 for(const q of candidates){const path=sim._findPath(p,q),last=path.at(-1);if(last&&Math.hypot(last.x-q.x,last.z-q.z)<.01&&Math.hypot(last.x-target.x,last.z-target.z)+1.1<=range+1e-8&&sim.setDestination(q))return true;}return false;
}
