// The assignment lives only on the worksite. No second busy flag can survive
// a cancellation, field loss or handover.
export function engineerAssignment(state,unitId) {
  if (!unitId) return;
  return Object.values(state.entities.structures).find(b=>
    b.construction?.engineerId===unitId || b.retrofit?.engineerId===unitId);
}

export const demolitionRefund=structure=>(structure.scrapCost??0)*.75;
