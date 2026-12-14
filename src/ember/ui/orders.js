// Input directions are expressed in the same ground basis as the real camera.
// The command queue applies speed, obstruction checks and final normalisation.
export function movement(held,rig) {
  const key = (a,b) => Number(held.has(a) || held.has(b));
  const right = key('KeyD','ArrowRight') - key('KeyA','ArrowLeft');
  const up = key('KeyW','ArrowUp') - key('KeyS','ArrowDown');
  const scale = 1/(Math.hypot(right,up)||1);
  return {
    x:(right*rig.right[0]+up*rig.up[0]/Math.sin(rig.pitch))*scale,
    z:(right*rig.right[2]+up*rig.up[2]/Math.sin(rig.pitch))*scale
  };
}

export function commandPort(frame,factionId,submit,radio) {
  const replies = new Map();
  function request(type,payload,onReply,assignedActor) {
    const {meta,factions,entities} = frame();
    const heroId = factions[factionId].heroEntityId;
    const actorId = type==='HERO_CONTROL' || type==='SQUAD_QUICK_ORDER' ? heroId :
      assignedActor ?? Object.values(entities.units).find(u=>u.factionId===factionId && u.hp>0)?.id ?? heroId;
    const receipt = submit({factionId,actorId,type,payload});
    function admitted(result) {
      if (!result.ok) {
        radio(result.message);
        onReply?.(result);
      } else {
        if (onReply) replies.set(result.seq,onReply);
        if (meta.paused && type!=='SET_PAUSED') radio('指令已排队，继续后执行。');
      }
      return result;
    }
    // The private room port acknowledges admission before broadcasting the
    // next seat frame. Only that frame may settle an accepted command.
    return receipt instanceof Promise ? receipt.then(admitted) : admitted(receipt);
  }
  function receive(results) {
    for (const result of results) if (result.factionId===factionId) {
      if (!result.ok) radio(result.message);
      replies.get(result.seq)?.(result);
      replies.delete(result.seq);
      if (result.ok && result.cancelledSites?.length) {
        radio('工程班组改派，已撤工 · 回收建材 +'+result.refund+'。');
      }
    }
  }
  return {request,receive};
}
