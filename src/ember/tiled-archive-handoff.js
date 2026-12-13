// A title page may inspect the R277 slot. Only a player entering the world takes the pen.
import {newCampusEpoch,readCampusEpoch} from './campus-restore-store.js';
import {fitsNorthSlot,NORTH_KEY} from './north-watch.js';
import {TILED_ID} from './tiled-campus.js';

export const ARCHIVE_HANDOFF='这份值守簿已在另一个窗口继续。';
export const ARCHIVE_CHANGED='值守簿已有新记录。请重读后再开局。';

function assertRecord(row){
 if(row?.mapId!==TILED_ID||row.version!==3||!row.player||!row.options||!row.layouts||
    !Array.isArray(row.bag)||!Array.isArray(row.containers)||!Array.isArray(row.logs)||
    ![1,2].includes(row.rpg?.version))throw Error('这份值守簿无法调阅，原档已保留。');
 return readCampusEpoch(row);
}

// A fresh game can replace only the slot the player saw and confirmed. A Continue
// always takes the complete latest *disk* record, never an older title-page snapshot.
export function takeTiledArchive(storage,key,titleRaw,{fresh=null,newEpoch=newCampusEpoch}={}){
 const latest=storage.getItem(key);
 if(fresh&&latest!==titleRaw)throw Error(ARCHIVE_CHANGED);
 const previous=latest===null?null:JSON.parse(latest),oldEpoch=previous?assertRecord(previous):'';
 const row=fresh||previous;assertRecord(row);
 const north=key===NORTH_KEY;
 if(!fitsNorthSlot(row,north)||previous&&!fitsNorthSlot(previous,north))throw Error('请按封面班次调阅值守簿。');
 const epoch=newEpoch(oldEpoch),raw=JSON.stringify({...row,campusEpoch:epoch});
 if(storage.getItem(key)!==latest)throw Error(ARCHIVE_CHANGED);
 storage.setItem(key,raw);
 return {epoch,raw,reload:!fresh&&latest!==titleRaw};
}
