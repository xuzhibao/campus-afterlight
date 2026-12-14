export const ROOM_SEAT='ember-campus:r277:v3:room-seat';

function target(options) {
  const url=new URL(location.pathname,location.origin);
  url.search=new URLSearchParams(options);
  return url;
}

export function canReturn() {
  try {return Boolean(sessionStorage.getItem(ROOM_SEAT));}
  catch {return false;}
}
export const openTable=faction=>location.assign(target(canReturn()?{room:'seat'}:{room:'create',faction}));
export const openSolo=()=>location.assign(target({}));

// Allocate the new browsing context during the click itself. A new tab can
// inherit a copy of sessionStorage; retire the copied host entry before
// loading any script there. The guest never receives the host key or opener.
export async function inviteWindow(grant) {
  const tab=window.open('about:blank','_blank');
  if(!tab) return '请允许打开对席窗口，再发出邀请。';
  tab.opener=null;
  try {
    tab.sessionStorage.removeItem(ROOM_SEAT);
    const issued=await grant();
    if(!issued.ok || tab.closed) {
      tab.close();
      return issued.message??'邀请窗口已关闭，请重新发出邀请。';
    }
    tab.sessionStorage.setItem(ROOM_SEAT,issued.invite);
    tab.location.replace(target({room:'seat'}));
    return '已发出邀请，等待对席接入。';
  } catch {
    tab.close();
    return '无法接入对席窗口，请重新发出邀请。';
  }
}
