// Pitch can release the turntable without changing the azimuth. Read yaw
// directly, including at full overhead where the ground look vector vanishes.
export function syncCameraBearing(rig,turn,bearing,step){
  const preset=rig.anglePreset, north=preset==='north', canTurn=preset==='dimetric';
  const degrees=(Math.round(rig.yaw*180/Math.PI)%360+360)%360;
  const mark=north?'正北':String(degrees).padStart(3,'0')+'°';
  const action=canTurn?'↻90°':north?'俯瞰':'自由';

  const disabled=!canTurn;
  if(turn.disabled!==disabled)turn.disabled=disabled;
  if(bearing.textContent!==mark||step.textContent!==action){
    if(bearing.textContent!==mark)bearing.textContent=mark;
    if(step.textContent!==action)step.textContent=action;
    const mode=canTurn?'斜角巡察':north?'正北俯瞰':'自由观察';
    const label=`${mode}，当前方位 ${degrees} 度${canTurn?'，转向 90 度':''}`;
    turn.setAttribute('aria-label',label);
    turn.title=label;
  }
  return preset;
}
