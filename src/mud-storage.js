export const SAVE_KEY='afterlight-rpg-v1';
export const RESULT_KEY='afterlight-rpg-dungeon-result-v1';
export const RUN_KEY='afterlight-rpg-dungeon-run-v1';
export function readJSON(storage,key){try{const raw=storage.getItem(key);return raw?JSON.parse(raw):null;}catch{return null;}}
export function writeJSON(storage,key,value){try{storage.setItem(key,JSON.stringify(value));return true;}catch{return false;}}
