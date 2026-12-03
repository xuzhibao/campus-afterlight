// Phase-aware estimate only. Walking speed, actual search and save are untouched.
export function districtTiming({
  phase, timeInPhase, outwardSeconds, returnSeconds,
  dayLength, nightLength, daySearchSeconds, nightSearchSeconds,
}) {
  if (!['day','night'].includes(phase) ||
      ![timeInPhase,outwardSeconds,returnSeconds].every(v=>Number.isFinite(v)&&v>=0) ||
      ![dayLength,nightLength,daySearchSeconds,nightSearchSeconds].every(v=>Number.isFinite(v)&&v>0)) return null;
  const cycle=dayLength+nightLength;
  if (!Number.isFinite(cycle)) return null;
  const phaseLength=phase==='day'?dayLength:nightLength;
  const elapsed=Math.min(phaseLength,timeInPhase);
  const departure=(phase==='day'?0:dayLength)+elapsed;
  const wallTime=departure+outwardSeconds;
  if(!Number.isFinite(wallTime)) return null;
  let t=wallTime%cycle;
  let remaining=1,searchSeconds=0;
  const ratePerCycle=dayLength/daySearchSeconds+nightLength/nightSearchSeconds;
  // Skip complete cycles at the arrival clock. Normal game data never needs this.
  if(remaining>ratePerCycle && ratePerCycle>0){
    const skip=Math.max(0,Math.ceil(remaining/ratePerCycle)-1);
    searchSeconds=skip*cycle;
    remaining-=skip*ratePerCycle;
  }
  if(!Number.isFinite(searchSeconds)) return null;
  for(let m=0;m<3&&remaining>1e-12;m++){
    const daylight=t<dayLength;
    const hold=(daylight?dayLength:cycle)-t;
    const duration=daylight?daySearchSeconds:nightSearchSeconds;
    const take=Math.min(remaining,hold/duration);
    searchSeconds+=take*duration;
    remaining-=take;
    t=daylight?dayLength:0;
  }
  if(remaining>1e-9 || !Number.isFinite(searchSeconds)) return null;
  const loadedAt=outwardSeconds+searchSeconds;
  const homeAt=loadedAt+returnSeconds;
  if(!Number.isFinite(homeAt))return null;
  const dusk=phase==='day'?dayLength-elapsed:0;
  return {
    searchSeconds, loadedAt, homeAt, seconds:Math.ceil(homeAt-1e-9),
    completesSearchByDusk:phase==='day'&&loadedAt<=dusk+1e-9,
    returnsByDusk:phase==='day'&&homeAt<=dusk+1e-9,
  };
}
