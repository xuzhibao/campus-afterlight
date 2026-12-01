import { validWorld } from '../sim/campus-rts.js';
export const RTS_SAVE_KEY = 'campus-afterlight.rts.slice.v1';
export function makeRtsStore(storage) {
  function read(key) {
    try {const raw=storage.getItem(key);if(raw===null)return {ok:true,world:null};const world=JSON.parse(raw);return validWorld(world)?{ok:true,world}:{ok:false,world:null};}
    catch { return {ok:false,world:null}; }
  }
  return {
    load() {
      const primary=read(RTS_SAVE_KEY);
      if(primary.ok && primary.world)return primary;
      const backup=read(RTS_SAVE_KEY+'.backup');
      if(backup.ok && backup.world)return {...backup,recovered:true};
      return {ok:primary.ok && backup.ok,world:null};
    },
    save(world) {
      if(!validWorld(world))return false;
      try {
        const previous=read(RTS_SAVE_KEY);
        if(previous.ok && previous.world)storage.setItem(RTS_SAVE_KEY+'.backup',JSON.stringify(previous.world));
        const raw=JSON.stringify(world);
        storage.setItem(RTS_SAVE_KEY,raw);
        return storage.getItem(RTS_SAVE_KEY)===raw;
      } catch {return false;}
    }
  };
}
