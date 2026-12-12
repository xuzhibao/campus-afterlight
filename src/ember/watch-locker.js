// The field label reports only what the survivor can see at arm's reach.
export function lockerCue(box, meters, reached) {
  if (!reached) return '距 ' + (meters < 10 ? meters.toFixed(1) : Math.round(meters)) + 'm · 需靠近';
  if (box.locked) return '上锁';
  if (box.searched === false) return '未搜';
  return box.items.length ? '可取' : '已空';
}

export function lockerTally(box, reached) {
  if (!reached || box.locked || box.searched === false) return '';
  const count = box.items.reduce((sum, row) => sum + row.qty, 0);
  return count ? '剩余 ' + count + ' 件' : '余量 0 件';
}
