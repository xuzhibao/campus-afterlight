import { validWorld } from '../sim/campus-rts.js';
export const RTS_SAVE_KEY = 'campus-afterlight.rts.slice.v1';
export function makeRtsStore(storage,{drill=false,routeMode=false,pressure=null}={}) {
  const isDrill=Boolean(drill),isRoutes=!isDrill&&Boolean(routeMode);
  const scanProfile=isRoutes&&(pressure==='calm'||pressure==='busy')?pressure:null;
  const key=RTS_SAVE_KEY+(isDrill?'.drill':isRoutes?(scanProfile?`.routes.${scanProfile}`:'.routes'):'');
  const valid=world=>validWorld(world)&&Boolean(world.encounter)===isDrill&&(isRoutes?world.routeMode===true:!world.routeMode)&&(scanProfile?world.scan?.profile===scanProfile:!world.scan);
  function read(key) {
    try {const raw=storage.getItem(key);if(raw===null)return {ok:true,world:null};const world=JSON.parse(raw);return valid(world)?{ok:true,world}:{ok:false,world:null};}
    catch { return {ok:false,world:null}; }
  }
  return {
    load() {
      const primary=read(key);
      if(primary.ok && primary.world)return primary;
      const backup=read(key+'.backup');
      if(backup.ok && backup.world)return {...backup,recovered:true};
      return {ok:primary.ok && backup.ok,world:null};
    },
    save(world) {
      if(!valid(world))return false;
      try {
        const previous=read(key);
        if(previous.ok && previous.world)storage.setItem(key+'.backup',JSON.stringify(previous.world));
        const raw=JSON.stringify(world);
        storage.setItem(key,raw);
        return storage.getItem(key)===raw;
      } catch {return false;}
    }
  };
}
